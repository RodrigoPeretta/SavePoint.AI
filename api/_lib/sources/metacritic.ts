import { z } from 'zod';
import type { GameDataResponse } from '../../../shared/game-data.js';
import {
  isMetacriticSlug,
  metacriticSlug,
  pickByNameAndYear,
  sameName,
} from '../../../src/domain/games/source-match.js';
import type { PlatformKey } from '../../../src/domain/platforms/catalog.js';
import {
  lookUp,
  SITE_TIMEOUT_MS,
  USER_AGENT,
  type PageResult,
  type SiteTarget,
} from './site.js';

/**
 * Metacritic adapter (guideline G9, nota-tempo/TD-01): the scores read from the
 * page of the game. Name, year and overall score come from the JSON-LD of the
 * page, the score of each platform from its cards. Never throws, and never uses
 * the search of the site (S3).
 */

type MetacriticSource = GameDataResponse['sources']['metacritic'];
type MetacriticData = Extract<MetacriticSource, { status: 'ok' }>['data'];

interface Page extends MetacriticData {
  /** Where the page was read, after any redirect. */
  readonly address: string;
  readonly name: string;
  readonly year: number | null;
}

/** The platform of a card, as its link names it. */
const PLATFORM_KEYS: ReadonlyMap<string, PlatformKey> = new Map([
  ['nintendo-switch', 'switch'],
  ['nintendo-switch-2', 'switch2'],
  ['playstation-5', 'ps5'],
  ['playstation-4', 'ps4'],
  ['xbox-series-x', 'xbox-series'],
  ['xbox-one', 'xbox-one'],
  ['pc', 'pc'],
  ['3ds', '3ds'],
  ['ios-iphoneipad', 'mobile'],
]);

const JSON_LD =
  /<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g;
const SCORE_CARD =
  /<a\b([^>]*data-testid="product-score-card"[^>]*)>([\s\S]*?)<\/a\s*>/g;

const scoreSchema = z.number().int().min(0).max(100);

const videoGameSchema = z.object({
  '@type': z.literal('VideoGame'),
  name: z.string().min(1),
  datePublished: z.string().nullish(),
  aggregateRating: z.object({ ratingValue: scoreSchema.nullish() }).nullish(),
});

function down(why: string, detail?: unknown): PageResult<never> {
  if (detail === undefined) console.warn(`metacritic: ${why}`);
  else console.warn(`metacritic: ${why}`, detail);
  return { ok: false, reason: 'source-down' };
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    // Another block may be the one of the game; without any, the page is unreadable.
    return null;
  }
}

/** The score of each platform; a card without one ("tbd") is left out. */
function platformScores(html: string): MetacriticData['platforms'] {
  const scores: MetacriticData['platforms'] = {};
  for (const [, attributes = '', content = ''] of html.matchAll(SCORE_CARD)) {
    const platform = /[?&;]platform=([a-z0-9-]+)/.exec(attributes)?.[1];
    const key = PLATFORM_KEYS.get(platform ?? '');
    const score = scoreSchema.safeParse(
      Number(/Metascore (\d+) out of 100/.exec(content)?.[1]),
    );
    if (key !== undefined && score.success) scores[key] = score.data;
  }
  return scores;
}

/** The year Metacritic appends to the name of a game with more than one page. */
const YEAR_SUFFIX = /^(.+?)\s*\((\d{4})\)$/;

/**
 * The names a page may stand for: as written and, for "Name (1998)", without
 * the year, which the year rule of R37 checks through `datePublished`.
 */
function namesOf(name: string): string[] {
  const bare = YEAR_SUFFIX.exec(name.trim())?.[1];
  return bare === undefined ? [name] : [name, bare];
}

/**
 * The page under the name that matches the game's: as written or, for
 * "Name (1998)", without the year; as written when neither does.
 */
function asNamed(name: string, page: Page): Page {
  const match = namesOf(page.name).find((pageName) => sameName(name, pageName));
  return { ...page, name: match ?? page.name };
}

/**
 * R37: the addresses that may hold the game. Metacritic gives a second page
 * with the same name the address "<slug>-<year>" (H-02), so every release year
 * of the game is tried next to the plain address. Never the search of the site.
 */
function candidateSlugs(
  name: string,
  years: readonly number[],
  saved: string | null,
): string[] {
  const slug = metacriticSlug(name);
  if (slug === null) return [];
  const slugs = [slug, ...years.map((year) => `${slug}-${String(year)}`)];
  return [...new Set(slugs)].filter(
    (candidate) => candidate !== saved && isMetacriticSlug(candidate),
  );
}

/**
 * Opens every candidate and keeps the page R37 picks among all of them. A
 * candidate that is down only counts when no page was picked: then the site is
 * reported down, as a plain address that is down always was.
 */
async function findByName(
  name: string,
  years: readonly number[],
  saved: string | null,
  signal: AbortSignal,
): Promise<PageResult<Page>> {
  const results = await Promise.all(
    candidateSlugs(name, years, saved).map(async (slug) =>
      openPage(slug, signal),
    ),
  );
  const pages = new Map<string, Page>();
  for (const result of results) {
    // One page reached through two addresses (a redirect) is one candidate.
    if (result.ok) pages.set(result.value.address, asNamed(name, result.value));
  }
  const picked = pickByNameAndYear(name, years, [...pages.values()]);
  if (picked !== null) return { ok: true, value: picked };
  const down = results.some(
    (result) => !result.ok && result.reason === 'source-down',
  );
  return { ok: false, reason: down ? 'source-down' : 'not-found' };
}

function readPage(slug: string, address: string, html: string): Page | null {
  for (const [, text = ''] of html.matchAll(JSON_LD)) {
    const game = videoGameSchema.safeParse(parseJson(text));
    if (!game.success) continue;
    const { name, datePublished, aggregateRating } = game.data;
    const year =
      /^\d{4}/.exec(datePublished ?? '')?.[0] ??
      YEAR_SUFFIX.exec(name.trim())?.[2];
    return {
      slug,
      address,
      name,
      year: year === undefined ? null : Number(year),
      overall: aggregateRating?.ratingValue ?? null,
      platforms: platformScores(html),
    };
  }
  return null;
}

async function openPage(
  slug: string,
  signal: AbortSignal,
): Promise<PageResult<Page>> {
  try {
    const url = `https://www.metacritic.com/game/${slug}/`;
    const response = await fetch(url, {
      headers: { 'user-agent': USER_AGENT, accept: 'text/html' },
      signal,
    });
    if (response.status === 404) return { ok: false, reason: 'not-found' };
    if (!response.ok) return down(`page answered ${String(response.status)}`);
    const address = response.url === '' ? url : response.url;
    const page = readPage(slug, address, await response.text());
    // A challenge page has no game either.
    return page === null
      ? down('page without the data of a game')
      : { ok: true, value: page };
  } catch (error) {
    return down(signal.aborted ? 'page timed out' : 'page failed', error);
  }
}

/** The scores of the game's page on Metacritic, stored or found by name (R37, S4). */
export async function fetchMetacritic(
  target: SiteTarget<string>,
): Promise<MetacriticSource> {
  const signal = AbortSignal.timeout(SITE_TIMEOUT_MS);
  const found = await lookUp(target, {
    open: async (slug) => openPage(slug, signal),
    find: async (name, years) => findByName(name, years, target.saved, signal),
  });
  if (found.status !== 'ok') return found;
  const { slug, overall, platforms } = found.data;
  return { status: 'ok', data: { slug, overall, platforms } };
}
