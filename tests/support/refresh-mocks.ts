import type { Page } from '@playwright/test';

/** What `/api/game-data` answers for a release (spec 4.3). */
export interface MockRelease {
  precision: 'day' | 'month' | 'quarter' | 'year' | 'tbd';
  date: string | null;
  origin: string;
}

/** The status of a site in an answer (F06 spec 4.3). */
export type MockSource<T> =
  | { status: 'ok'; data: T }
  | { status: 'none' }
  | { status: 'skipped' }
  | { status: 'failed'; reason: 'source-down' | 'not-found' };

export interface MockMetacritic {
  slug: string;
  overall: number | null;
  /** Keys of the catalog (`switch`, `ps5`, `pc`...). */
  platforms: Record<string, number>;
}

export interface MockHltb {
  id: number;
  main: number | null;
  mainExtra: number | null;
}

/** The time of the IGDB (spec 4.3). */
export type MockPlaytime =
  | { status: 'ok'; main: number | null; mainExtra: number | null }
  | { status: 'failed' };

export interface MockGameData {
  coverUrl?: string | null;
  genres?: string[];
  releases?: Record<string, MockRelease>;
  /** The release of each origin, per platform (R28); left out, the answer has no such field. */
  releasesByOrigin?: Record<
    string,
    Record<string, Pick<MockRelease, 'precision' | 'date'>>
  >;
  /** The IGDB time; left out, the answer has no such field (the app reads `ok` with no numbers). */
  playtime?: MockPlaytime;
  /** Left out, the answer has no such source (the app reads `skipped`). */
  metacritic?: MockSource<MockMetacritic>;
  hltb?: MockSource<MockHltb>;
}

/** Sources of the sites for the answers. */
export function mockMetacritic(
  slug: string,
  overall: number | null,
  platforms: Record<string, number> = {},
): MockSource<MockMetacritic> {
  return { status: 'ok', data: { slug, overall, platforms } };
}

export function mockHltb(
  id: number,
  main: number | null,
  mainExtra: number | null,
): MockSource<MockHltb> {
  return { status: 'ok', data: { id, main, mainExtra } };
}

export const SOURCE_NONE = { status: 'none' } as const;
export const SOURCE_DOWN = { status: 'failed', reason: 'source-down' } as const;
export const SOURCE_GONE = { status: 'failed', reason: 'not-found' } as const;

/** Body of a `/api/game-data` answer with the IGDB source `ok`. */
export function gameDataOk(data: MockGameData = {}): string {
  return JSON.stringify({
    sources: {
      igdb: {
        status: 'ok',
        data: {
          coverUrl: data.coverUrl ?? null,
          genres: data.genres ?? [],
          releases: data.releases ?? {},
          releasesByOrigin: data.releasesByOrigin,
          playtime: data.playtime,
        },
      },
      metacritic: data.metacritic,
      hltb: data.hltb,
    },
  });
}

/** Body of a `/api/game-data` answer with the IGDB source failed (the sites as given, else not asked). */
export function gameDataFailed(
  reason: 'source-down' | 'not-found' = 'source-down',
  sites: {
    metacritic?: MockSource<MockMetacritic>;
    hltb?: MockSource<MockHltb>;
  } = {},
): string {
  return JSON.stringify({
    sources: { igdb: { status: 'failed', reason }, ...sites },
  });
}

/** A release on `switch`, the platform of the helpers' games. */
export function switchRelease(
  date: string,
  origin = 'worldwide',
): Record<string, MockRelease> {
  return { switch: { precision: 'day', date, origin } };
}

/** A body, or `null` for a request that never reaches the `/api` (network failure). */
export type GameDataAnswer = string | null;

export interface GameDataCall {
  igdbId: number;
  startedAt: number;
  endedAt: number;
  /** The identification and the sources the request carried (F06 S1, S10, S11); `null` = not sent. */
  metacritic: string | null;
  hltb: number | null;
  skip: string | null;
}

export interface GameDataMock {
  calls: GameDataCall[];
  /** The most requests that were waiting for an answer at the same time. */
  maxInFlight: () => number;
  /** From now on the answers wait for `release()`. */
  hold: () => void;
  release: () => void;
}

export interface GameDataOptions {
  /** The answer for the call; the default is IGDB down. */
  answer?: (
    igdbId: number,
    index: number,
    call: GameDataCall,
  ) => GameDataAnswer;
  /** How long each answer takes, in ms. */
  delayMs?: number;
}

/**
 * Answers `/api/game-data` (registered after the default route, so it wins),
 * records every call with the instants it started and was answered, and can
 * hold the answers until `release()`.
 */
export async function routeGameData(
  page: Page,
  options: GameDataOptions = {},
): Promise<GameDataMock> {
  const calls: GameDataCall[] = [];
  let inFlight = 0;
  let most = 0;
  let gate: Promise<void> = Promise.resolve();
  let open: (() => void) | null = null;
  await page.route('**/api/game-data*', async (route) => {
    const params = new URL(route.request().url()).searchParams;
    const igdbId = Number(params.get('igdbId'));
    const hltb = params.get('hltb');
    const call: GameDataCall = {
      igdbId,
      startedAt: Date.now(),
      endedAt: 0,
      metacritic: params.get('metacritic'),
      hltb: hltb === null ? null : Number(hltb),
      skip: params.get('skip'),
    };
    const index = calls.length;
    calls.push(call);
    inFlight += 1;
    most = Math.max(most, inFlight);
    const myGate = gate;
    try {
      await myGate;
      if ((options.delayMs ?? 0) > 0) {
        await new Promise((resolve) => setTimeout(resolve, options.delayMs));
      }
      const answer =
        options.answer === undefined
          ? gameDataFailed()
          : options.answer(igdbId, index, call);
      call.endedAt = Date.now();
      inFlight -= 1;
      if (answer === null) {
        await route.abort('failed');
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: answer,
        });
      }
    } catch {
      // the page went away (reload, sign out) while the answer was pending
      inFlight = Math.max(0, inFlight - 1);
      call.endedAt = call.endedAt === 0 ? Date.now() : call.endedAt;
    }
  });
  return {
    calls,
    maxInFlight: () => most,
    hold: () => {
      gate = new Promise<void>((resolve) => {
        open = resolve;
      });
    },
    release: () => {
      open?.();
    },
  };
}

/** A game of the account linked to IGDB on the Switch, with a day release (rows of `insertGame`). */
export function igdbRow(
  igdbId: number,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    platform: 'switch',
    igdb_id: igdbId,
    release_precision: 'day',
    release_date: '2027-03-15',
    release_origin: 'worldwide',
    category_genre: 'adventure',
    ownership: 'NAO_TENHO',
    ...extra,
  };
}

/** Moves inside the app without reloading it (a reload would cancel the Atualizar tudo, S15). */
export async function navigateInApp(page: Page, path: string): Promise<void> {
  await page.evaluate((target) => {
    window.history.pushState({}, '', target);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
}
