import { HowLongToBeatService, type Failure } from 'howlongtobeat-ts';
import { z } from 'zod';
import type { GameDataResponse } from '../../../shared/game-data.js';
import { hoursFromSeconds } from '../../../src/domain/games/playtime.js';
import { pickByNameAndYear } from '../../../src/domain/games/source-match.js';
import {
  lookUp,
  SITE_TIMEOUT_MS,
  USER_AGENT,
  type PageResult,
  type SiteTarget,
} from './site.js';

/**
 * HowLongToBeat adapter (guideline G9, nota-tempo/TD-02, TD-03): the only file
 * that knows `howlongtobeat-ts`. The library names the app in every request and
 * reports the anti-bot page as a refusal, which is a failure here: nothing is
 * tried around it. Never throws.
 */

type HltbSource = GameDataResponse['sources']['hltb'];

/** An entry of the library, from the search or from a game page. */
const entrySchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  type: z.string(),
  /** 0 when unknown. */
  releaseYear: z.number().int(),
  /** Seconds. */
  mainTime: z.number().nullish(),
  mainExtraTime: z.number().nullish(),
});

type Entry = z.infer<typeof entrySchema>;

function down(why: string, detail?: unknown): PageResult<never> {
  if (detail === undefined) console.warn(`howlongtobeat: ${why}`);
  else console.warn(`howlongtobeat: ${why}`, detail);
  return { ok: false, reason: 'source-down' };
}

function failed(what: string, failure: Failure): PageResult<never> {
  return down(`${what} failed (${failure.kind ?? 'unknown'})`, failure.error);
}

/** The library with one deadline for all its requests, reading the body included. */
function service(): HowLongToBeatService {
  const deadline = AbortSignal.timeout(SITE_TIMEOUT_MS);
  return new HowLongToBeatService({
    userAgents: [USER_AGENT],
    retries: 0,
    // The names are compared here (R37), not by the library.
    minSimilarity: 0,
    fetch: async (input, init) => fetch(input, { ...init, signal: deadline }),
  });
}

async function openPage(
  hltb: HowLongToBeatService,
  id: number,
): Promise<PageResult<Entry>> {
  const page = await hltb.getById(id);
  if (!page.success) {
    return page.status === 404
      ? { ok: false, reason: 'not-found' }
      : failed('page', page);
  }
  const entry = entrySchema.safeParse(page.data);
  return entry.success
    ? { ok: true, value: entry.data }
    : down('unexpected page', entry.error.message);
}

async function search(
  hltb: HowLongToBeatService,
  name: string,
  years: readonly number[],
): Promise<PageResult<Entry>> {
  const results = await hltb.search(name);
  if (!results.success) return failed('search', results);
  const entries = z.array(entrySchema).safeParse(results.data);
  if (!entries.success) {
    return down('unexpected search response', entries.error.message);
  }
  const picked = pickByNameAndYear(
    name,
    years,
    entries.data
      .filter(({ type }) => type !== 'hack')
      .map((entry) => ({
        ...entry,
        year: entry.releaseYear === 0 ? null : entry.releaseYear,
      })),
  );
  return picked === null
    ? { ok: false, reason: 'not-found' }
    : { ok: true, value: picked };
}

/** The times of the game's page on HowLongToBeat, stored or found by name (R37, S4). */
export async function fetchHowLongToBeat(
  target: SiteTarget<number>,
): Promise<HltbSource> {
  const hltb = service();
  const found = await lookUp(target, {
    open: async (id) => openPage(hltb, id),
    find: async (name, years) => search(hltb, name, years),
  });
  if (found.status !== 'ok') return found;
  const { id, mainTime, mainExtraTime } = found.data;
  return {
    status: 'ok',
    data: {
      id,
      main: hoursFromSeconds(mainTime),
      mainExtra: hoursFromSeconds(mainExtraTime),
    },
  };
}
