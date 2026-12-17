import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import {
  refreshable,
  type RefreshResult,
} from '@/domain/games/refresh-summary';
import {
  joinOrStartRefresh,
  SITES,
  type RefreshOutcome,
  type Site,
} from './game-refresh';
import { fetchGames, type Game } from './games';

/**
 * Atualizar tudo (F05 S13 to S18, architecture/TD-12): the sequence runs in the
 * open app, outside React, so it goes on from one screen to the next. One at a
 * time for the whole app.
 */

/** Pause between the end of one game and the start of the next (S13). */
const GAP_MS = 1_000;

/** Games in a row a site may leave without an answer before it is skipped (F06 S10). */
const DOWN_LIMIT = 3;

/** A site that stopped answering and in how many games it was not asked. */
export interface SkippedSite {
  readonly site: Site;
  readonly games: number;
}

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
      /** Left out when no site was skipped. */
      readonly skipped?: readonly SkippedSite[];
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

/** F06 S10: the sites that stopped answering in this sequence. */
class SiteWatch {
  readonly #down = new Map<Site, number>();
  readonly #skipped = new Map<Site, number>();

  /** The sites not to ask about the next game. */
  skip(): readonly Site[] {
    return SITES.filter((site) => (this.#down.get(site) ?? 0) >= DOWN_LIMIT);
  }

  record(sent: readonly Site[], sites: RefreshOutcome['sites']): void {
    for (const site of SITES) {
      const state = sites[site];
      if (sent.includes(site)) {
        if (state === 'skipped') {
          this.#skipped.set(site, (this.#skipped.get(site) ?? 0) + 1);
        }
      } else if (state === 'down') {
        this.#down.set(site, (this.#down.get(site) ?? 0) + 1);
      } else if (state === 'answered') {
        this.#down.set(site, 0);
      }
    }
  }

  skipped(): readonly SkippedSite[] {
    return [...this.#skipped].map(([site, games]) => ({ site, games }));
  }
}

async function refreshOne(
  queryClient: QueryClient,
  { id, title }: Pick<Game, 'id' | 'title'>,
  watch: SiteWatch,
): Promise<RefreshResult> {
  const skip = watch.skip();
  const outcome = await joinOrStartRefresh(queryClient, { id, skip });
  watch.record(skip, outcome.sites);
  const { changes, failures } = outcome;
  return { gameId: id, title, status: 'refreshed', changes, failures };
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
  const watch = new SiteWatch();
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
      results.push(await refreshOne(queryClient, game, watch));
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
  const skipped = watch.skipped();
  finish({
    status: 'done',
    end,
    done: results.length,
    total,
    results: [...results, ...withoutIgdb],
    ...(skipped.length > 0 ? { skipped } : {}),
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
