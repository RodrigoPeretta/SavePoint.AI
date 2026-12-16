import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import {
  refreshable,
  type RefreshResult,
} from '@/domain/games/refresh-summary';
import { joinOrStartRefresh, type RefreshTarget } from './game-refresh';
import { fetchGames } from './games';

/**
 * Atualizar tudo (F05 S13 to S18, architecture/TD-12): the sequence runs in the
 * open app, outside React, so it goes on from one screen to the next. One at a
 * time for the whole app.
 */

/** Pause between the end of one game and the start of the next (S13). */
const GAP_MS = 1_000;

export type RefreshAllState =
  | { readonly status: 'idle' }
  /** Reading the games of the account. */
  | { readonly status: 'starting' }
  | {
      readonly status: 'running';
      /** Position of the game being refreshed, from 1. */
      readonly current: number;
      /** Only the games with IGDB (S14). */
      readonly total: number;
      /** Cancelar was pressed: it stops after the current game (S15). */
      readonly cancelling: boolean;
    }
  | {
      readonly status: 'done';
      readonly end: 'finished' | 'cancelled' | 'offline';
      readonly done: number;
      readonly total: number;
      readonly results: readonly RefreshResult[];
    }
  /** The games could not be read. */
  | { readonly status: 'failed' }
  /** There was no game to go through. */
  | { readonly status: 'empty' };

const IDLE: RefreshAllState = { status: 'idle' };

let state: RefreshAllState = IDLE;
/** The sequence in progress; aborting it stops it before the next game. */
let current: AbortController | null = null;
const listeners = new Set<() => void>();

function setState(next: RefreshAllState): void {
  state = next;
  for (const listener of listeners) listener();
}

/** Waits `ms`, or until the sequence is stopped. */
async function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const finish = (): void => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener('abort', finish);
    if (signal.aborted) finish();
  });
}

async function refreshOne(
  queryClient: QueryClient,
  game: RefreshTarget & { readonly title: string },
): Promise<RefreshResult> {
  const { id, igdbId, title } = game;
  const { changes, failure } = await joinOrStartRefresh(queryClient, {
    id,
    igdbId,
  });
  return failure === null
    ? { gameId: id, title, status: 'refreshed', changes }
    : { gameId: id, title, status: 'failed', reason: failure };
}

/**
 * Refreshes the games of `ids` (`null` = every game of the account) one after
 * the other, oldest first. Ignored while another sequence runs (S16). A game
 * that fails does not stop the others; losing the connection does (S17).
 */
async function startRefreshAll(
  queryClient: QueryClient,
  ids: readonly string[] | null,
): Promise<void> {
  if (current !== null) return;
  const run = new AbortController();
  current = run;
  /** `false` after `dropRefreshAll`: the sequence is no longer shown. */
  const shown = (): boolean => current === run;
  const finish = (next: RefreshAllState): void => {
    if (!shown()) return;
    current = null;
    setState(next);
  };

  setState({ status: 'starting' });
  let games;
  try {
    games = (await fetchGames()).toReversed();
  } catch {
    finish({ status: 'failed' });
    return;
  }
  if (ids !== null) games = games.filter((game) => ids.includes(game.id));
  if (games.length === 0) {
    finish({ status: 'empty' });
    return;
  }

  const targets = refreshable(games);
  const total = targets.length;
  const results: RefreshResult[] = [];
  let end: 'finished' | 'cancelled' | 'offline' = 'finished';
  for (const game of targets) {
    if (results.length > 0) await pause(GAP_MS, run.signal);
    if (run.signal.aborted) end = 'cancelled';
    else if (!window.navigator.onLine) end = 'offline';
    if (end !== 'finished') break;
    setState({
      status: 'running',
      current: results.length + 1,
      total,
      cancelling: false,
    });
    try {
      results.push(await refreshOne(queryClient, game));
    } catch {
      if (!window.navigator.onLine) {
        end = 'offline';
        break;
      }
      const { id, title } = game;
      results.push({
        gameId: id,
        title,
        status: 'failed',
        reason: 'not-saved',
      });
    }
  }

  const withoutIgdb = games
    .filter((game) => game.igdbId === null)
    .map(({ id, title }): RefreshResult => ({
      gameId: id,
      title,
      status: 'no-igdb',
    }));
  finish({
    status: 'done',
    end,
    done: results.length,
    total,
    results: [...results, ...withoutIgdb],
  });
}

/** S15: stops after the game being refreshed; what was refreshed stays. */
export function cancelRefreshAll(): void {
  if (current === null) return;
  current.abort();
  if (state.status === 'running') setState({ ...state, cancelling: true });
}

/** "Fechar": takes the summary away. */
export function closeRefreshAll(): void {
  if (current === null) setState(IDLE);
}

/** S15: the session ended; same as Cancelar, without a summary. */
export function dropRefreshAll(): void {
  current?.abort();
  current = null;
  setState(IDLE);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function snapshot(): RefreshAllState {
  return state;
}

/** The Atualizar tudo in progress or just finished, the same on every screen. */
export function useRefreshAll(): RefreshAllState {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** Starts the Atualizar tudo for a list of game ids, or for every game (`null`). */
export function useStartRefreshAll(): (ids: readonly string[] | null) => void {
  const queryClient = useQueryClient();
  return (ids) => {
    void startRefreshAll(queryClient, ids);
  };
}
