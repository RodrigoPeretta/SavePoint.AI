import {
  gameDataResponseSchema,
  type GameDataResponse,
} from '@shared/game-data';
import {
  useMutationState,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useState } from 'react';
import { localToday } from '@/domain/dates';
import {
  applyRefresh,
  type GameChange,
  type RefreshFailure,
  type RequestedPages,
} from '@/domain/games/refresh';
import { apiGet } from './api-client';
import { GAMES_KEY, readGame, writeGameIfUnchanged } from './games';
import { sessionToken } from './session-token';

/**
 * Atualizar of one game (F05, spec 4.4): the function only reads the sources;
 * the rules run here and the app writes, under RLS (architecture/TD-02).
 */

/** Longer than the function may take with every source slow (F06 4.4), so a hung request still ends. */
const REQUEST_TIMEOUT_MS = 60_000;

/** How old a finished refresh may be for a screen opened after it to still show its result. */
const RECENT_MS = 60_000;

/** The sites an Atualizar may leave out (F06 S10). */
export const SITES = ['metacritic', 'hltb'] as const;
export type Site = (typeof SITES)[number];

/** `answered`: it responded, even without the game; `down`: it did not. */
type SiteState = 'answered' | 'down' | 'skipped';

interface RefreshTarget {
  readonly id: string;
  /** The sites not to ask. */
  readonly skip?: readonly Site[];
}

export interface RefreshOutcome {
  readonly changes: readonly GameChange[];
  /** The sources that failed (F06 S7); the others were written. */
  readonly failures: readonly RefreshFailure[];
  readonly sites: Readonly<Record<Site, SiteState>>;
}

type Sources = GameDataResponse['sources'];

/** Nothing was asked: the game is gone, or has no IGDB (R32). */
const NOT_ASKED: RefreshOutcome = {
  changes: [],
  failures: [],
  sites: { metacritic: 'skipped', hltb: 'skipped' },
};

function siteState(source: Sources[Site]): SiteState {
  if (source.status === 'skipped') return 'skipped';
  return source.status === 'failed' && source.reason === 'source-down'
    ? 'down'
    : 'answered';
}

async function fetchSources(
  igdbId: number,
  pages: RequestedPages,
  skip: readonly Site[],
): Promise<Sources> {
  const params = new URLSearchParams({ igdbId: String(igdbId) });
  if (pages.metacriticSlug !== null) {
    params.set('metacritic', pages.metacriticSlug);
  }
  if (pages.hltbId !== null) params.set('hltb', String(pages.hltbId));
  if (skip.length > 0) params.set('skip', skip.join(','));
  const body = await apiGet(`game-data?${params.toString()}`, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    token: await sessionToken(),
  });
  return gameDataResponseSchema.parse(body).sources;
}

/**
 * The request carries the pages stored right now (F06 S11). S9: the rules are
 * applied to the game as stored at the moment of writing, and the write only
 * counts if nothing changed it since that read; if something did, it reads and
 * applies once more. A game deleted meanwhile ends quietly.
 */
async function refreshGame({
  id,
  skip = [],
}: RefreshTarget): Promise<RefreshOutcome> {
  const asked = (await readGame(id))?.game;
  if (asked === undefined || asked.igdbId === null) return NOT_ASKED;
  const sources = await fetchSources(asked.igdbId, asked, skip);
  const sites = {
    metacritic: siteState(sources.metacritic),
    hltb: siteState(sources.hltb),
  };
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const stored = await readGame(id);
    if (stored === null) return NOT_ASKED;
    const { patch, changes, failures } = applyRefresh(
      stored.game,
      sources,
      localToday(),
      asked,
    );
    if (await writeGameIfUnchanged(id, stored.updatedAt, patch)) {
      return { changes, failures, sites };
    }
  }
  throw new Error('the game kept changing while it was refreshed');
}

function refreshKey(id: string): readonly ['refresh', string] {
  return ['refresh', id];
}

/**
 * Runs the Atualizar of a game as a mutation of the cache, not of a component:
 * it goes on when the screen that started it closes (S8), and the Detalhe shows
 * it whoever started it.
 */
async function startRefresh(
  queryClient: QueryClient,
  target: RefreshTarget,
): Promise<RefreshOutcome> {
  return queryClient
    .getMutationCache()
    .build<RefreshOutcome, Error, RefreshTarget, unknown>(queryClient, {
      mutationKey: refreshKey(target.id),
      mutationFn: refreshGame,
      // Offline it fails at once instead of waiting for the connection (S6).
      networkMode: 'always',
      onSuccess: () => {
        // Not awaited: the refresh is over once written, even if this read waits.
        void queryClient.invalidateQueries({ queryKey: GAMES_KEY });
      },
    })
    .execute(target);
}

/**
 * The Atualizar of a game as a step of a sequence: when one of this game is
 * already running, waits for it and gives its outcome (or its error) instead of
 * asking the sources twice. The latest one, which read the game last.
 */
export async function joinOrStartRefresh(
  queryClient: QueryClient,
  target: RefreshTarget,
): Promise<RefreshOutcome> {
  const running = queryClient
    .getMutationCache()
    .findAll({
      mutationKey: refreshKey(target.id),
      exact: true,
      status: 'pending',
    })
    .at(-1);
  if (running === undefined) return startRefresh(queryClient, target);
  // On a mutation that is running, `continue` only returns its promise.
  return (await running.continue()) as RefreshOutcome;
}

/**
 * S8, F06 S15: starts the Atualizar of a game just saved, linked or edited, in
 * the background.
 * Its failure undoes nothing; the Detalhe shows it.
 */
export function useBackgroundRefresh(): (target: RefreshTarget) => void {
  const queryClient = useQueryClient();
  return (target) => {
    startRefresh(queryClient, target).catch(() => undefined);
  };
}

export interface RefreshState {
  readonly pending: boolean;
  /** The result of the last refresh, if recent; `null` before, during, or on failure. */
  readonly outcome: RefreshOutcome | null;
  /** The last refresh did not reach the function or could not be written (S6). */
  readonly failed: boolean;
  /** Starts a refresh, unless one of this game is running (S3). */
  readonly start: () => void;
}

/** The Atualizar of one game, as the Detalhe shows it. */
export function useRefreshGame(id: string): RefreshState {
  const refresh = useBackgroundRefresh();
  const [openedAt] = useState(() => Date.now());
  const runs = useMutationState({
    filters: { mutationKey: refreshKey(id), exact: true },
    select: ({ state }) => ({
      status: state.status,
      outcome: state.data as RefreshOutcome | undefined,
      submittedAt: state.submittedAt,
    }),
  });
  const last = runs.at(-1);
  const pending = runs.some((run) => run.status === 'pending');
  const shown =
    !pending && last !== undefined && last.submittedAt > openedAt - RECENT_MS;
  return {
    pending,
    outcome: shown ? (last.outcome ?? null) : null,
    failed: shown && last.status === 'error',
    start: () => {
      if (!pending) refresh({ id });
    },
  };
}
