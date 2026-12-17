import type { Release } from '../../src/domain/games/release';
import type { applyRefresh } from '../../src/domain/games/refresh';

/**
 * Builders of the `sources` that `applyRefresh` reads (F06 spec 4.3): the
 * answer of `/api/game-data` after the schema filled in what is missing, so
 * every source is always there. A source left out of `sources()` is `skipped`
 * (not asked), and the IGDB is `ok` with nothing in it.
 */

export type Sources = Parameters<typeof applyRefresh>[1];

export interface IgdbRelease {
  precision: string;
  date: string | null;
  origin: string;
}

export type Playtime =
  | { status: 'ok'; main: number | null; mainExtra: number | null }
  | { status: 'failed' };

export interface IgdbData {
  coverUrl: string | null;
  genres: string[];
  releases: Record<string, IgdbRelease>;
  releasesByOrigin: Record<string, Record<string, Release>>;
  playtime: Playtime;
}

export const SKIPPED = { status: 'skipped' } as const;
export const NONE = { status: 'none' } as const;
export const DOWN = { status: 'failed', reason: 'source-down' } as const;
export const GONE = { status: 'failed', reason: 'not-found' } as const;
export const PLAYTIME_DOWN: Playtime = { status: 'failed' };

export function igdbOk(data: Partial<IgdbData> = {}): object {
  return {
    status: 'ok',
    data: {
      coverUrl: null,
      genres: [],
      releases: {},
      releasesByOrigin: {},
      playtime: { status: 'ok', main: null, mainExtra: null },
      ...data,
    },
  };
}

/** The IGDB with a time and nothing else. */
export function igdbWithTime(
  main: number | null,
  mainExtra: number | null,
): object {
  return igdbOk({ playtime: { status: 'ok', main, mainExtra } });
}

export function metacriticOk(
  overall: number | null,
  platforms: Record<string, number> = {},
  slug = 'hades',
): object {
  return { status: 'ok', data: { slug, overall, platforms } };
}

export function hltbOk(
  main: number | null,
  mainExtra: number | null,
  id = 62941,
): object {
  return { status: 'ok', data: { id, main, mainExtra } };
}

export interface SourcesInput {
  igdb?: object;
  metacritic?: object;
  hltb?: object;
}

export function sources(input: SourcesInput = {}): Sources {
  return {
    igdb: input.igdb ?? igdbOk(),
    metacritic: input.metacritic ?? SKIPPED,
    hltb: input.hltb ?? SKIPPED,
  } as Sources;
}
