import type { Page } from '@playwright/test';

/** What `/api/game-data` answers for a release (spec 4.3). */
export interface MockRelease {
  precision: 'day' | 'month' | 'quarter' | 'year' | 'tbd';
  date: string | null;
  origin: string;
}

export interface MockGameData {
  coverUrl?: string | null;
  genres?: string[];
  releases?: Record<string, MockRelease>;
  /** The release of each origin, per platform (R28); left out, the answer has no such field. */
  releasesByOrigin?: Record<
    string,
    Record<string, Pick<MockRelease, 'precision' | 'date'>>
  >;
}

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
        },
      },
    },
  });
}

/** Body of a `/api/game-data` answer with the IGDB source failed. */
export function gameDataFailed(
  reason: 'source-down' | 'not-found' = 'source-down',
): string {
  return JSON.stringify({ sources: { igdb: { status: 'failed', reason } } });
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
  answer?: (igdbId: number, index: number) => GameDataAnswer;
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
    const igdbId = Number(
      new URL(route.request().url()).searchParams.get('igdbId'),
    );
    const call: GameDataCall = { igdbId, startedAt: Date.now(), endedAt: 0 };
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
          : options.answer(igdbId, index);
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
