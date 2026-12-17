import { z } from 'zod';
import type { IgdbGameData } from '../../../shared/game-data.js';
import type { GameSearchResult } from '../../../shared/games-search.js';
import { RESULTS_MAX } from '../../../shared/games-search.js';
import { genreKeysFromIgdb } from '../../../src/domain/games/genres.js';
import {
  pickRelease,
  releasesByOrigin,
  type ReleaseEntry,
} from '../../../src/domain/games/igdb-release.js';
import {
  quarterStart,
  validateRelease,
  type Release,
} from '../../../src/domain/games/release.js';
import {
  PLATFORM_CATALOG,
  platformKeyFromIgdb,
  type PlatformKey,
} from '../../../src/domain/platforms/catalog.js';
import type { Result } from '../../../src/domain/result.js';
import { env } from '../env.js';

/**
 * IGDB adapter (guideline G9, architecture/TD-05, TD-14; F03 S1 to S4, F05
 * S2): the Twitch token kept for the function instance, the Apicalypse queries
 * (search and one game), the raw response schema and the mapping to the
 * `shared/` contracts. Never throws: every failure is `source-down` with a
 * `console.warn` of the source and why.
 */

const TWITCH_URL = 'https://id.twitch.tv/oauth2/token';
const IGDB_URL = 'https://api.igdb.com/v4/games';
const COVER_URL = 'https://images.igdb.com/igdb/image/upload/t_cover_big';
const TIMEOUT_MS = 8_000;
/** The token is renewed this long before it expires (S4). */
const TOKEN_MARGIN_MS = 60_000;
/** Main games, standalone expansions, remakes, remasters, expanded games, ports (S3). */
const GAME_TYPES = '0,4,8,9,10,11';
const FIELDS = [
  'name',
  'cover.image_id',
  'first_release_date',
  'genres',
  'platforms',
  'release_dates.platform',
  'release_dates.date_format',
  'release_dates.y',
  'release_dates.m',
  'release_dates.date',
  'release_dates.release_region.region',
  'release_dates.status.name',
].join(',');

const tokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
});

const rawReleaseSchema = z.object({
  platform: z.number().int().optional(),
  date_format: z.number().int().optional(),
  y: z.number().int().optional(),
  m: z.number().int().optional(),
  date: z.number().optional(),
  release_region: z.object({ region: z.string().optional() }).optional(),
  status: z.object({ name: z.string().optional() }).optional(),
});

const rawGameSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  cover: z.object({ image_id: z.string().min(1) }).optional(),
  first_release_date: z.number().optional(),
  genres: z.array(z.number().int()).optional(),
  platforms: z.array(z.number().int()).optional(),
  release_dates: z.array(rawReleaseSchema).optional(),
});

const rawResponseSchema = z.array(rawGameSchema);

type RawGame = z.infer<typeof rawGameSchema>;
type RawRelease = z.infer<typeof rawReleaseSchema>;

interface SourceDown {
  ok: false;
  reason: 'source-down';
}

function down(why: string, detail?: unknown): SourceDown {
  if (detail === undefined) console.warn(`igdb: ${why}`);
  else console.warn(`igdb: ${why}`, detail);
  return { ok: false, reason: 'source-down' };
}

// Process-wide value with an expiry (guideline N7): the Twitch app token.
let cachedToken: { value: string; expiresAt: number } | null = null;

async function twitchToken(
  clientId: string,
  clientSecret: string,
  renew: boolean,
): Promise<Result<string, 'source-down'>> {
  if (
    !renew &&
    cachedToken !== null &&
    Date.now() < cachedToken.expiresAt - TOKEN_MARGIN_MS
  ) {
    return { ok: true, value: cachedToken.value };
  }
  const url = new URL(TWITCH_URL);
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('client_secret', clientSecret);
  url.searchParams.set('grant_type', 'client_credentials');
  try {
    const response = await fetch(url, {
      method: 'POST',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      return down(`Twitch token refused (${String(response.status)})`);
    }
    const parsed = tokenSchema.safeParse(await response.json());
    if (!parsed.success) {
      return down('unexpected Twitch token response', parsed.error.message);
    }
    cachedToken = {
      value: parsed.data.access_token,
      expiresAt: Date.now() + parsed.data.expires_in * 1000,
    };
    return { ok: true, value: cachedToken.value };
  } catch (error) {
    return down('Twitch token request failed', error);
  }
}

/**
 * Makes the search text safe inside an Apicalypse string literal: each run of
 * control characters (newlines, tabs, NUL...) becomes one space, then `\` and
 * `"` are escaped (review R-SEC-01).
 */
function escapeQuery(text: string): string {
  return text
    .replace(/\p{Cc}+/gu, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"');
}

function queryBody(text: string, platform: PlatformKey | null): string {
  const ids =
    platform === null
      ? null
      : PLATFORM_CATALOG.find((item) => item.key === platform)?.igdbIds;
  const where =
    ids === undefined || ids === null
      ? `game_type = (${GAME_TYPES})`
      : `game_type = (${GAME_TYPES}) & platforms = (${ids.join(',')})`;
  return [
    `search "${escapeQuery(text)}";`,
    `fields ${FIELDS};`,
    `where ${where};`,
    `limit ${String(RESULTS_MAX)};`,
  ].join(' ');
}

function utcDate(seconds: number): string {
  return new Date(seconds * 1000).toISOString().slice(0, 10);
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * F03 spec 4.3: `date_format` 0 day, 1 month, 2 year, 3 to 6 quarter, 7 TBD.
 * `null` when the record cannot be read: it must not pass for an announced TBD,
 * which would erase a known date (R26).
 */
function toRelease(raw: RawRelease): Release | null {
  const fromDate = raw.date === undefined ? null : utcDate(raw.date);
  const year =
    raw.y ?? (fromDate === null ? null : Number(fromDate.slice(0, 4)));
  const month =
    raw.m ?? (fromDate === null ? null : Number(fromDate.slice(5, 7)));
  const format = raw.date_format;
  let release: Release | null = null;
  if (format === 7) {
    release = { precision: 'tbd', date: null };
  } else if (format === 0 && fromDate !== null) {
    release = { precision: 'day', date: fromDate };
  } else if (
    (format === 0 || format === 1) &&
    year !== null &&
    month !== null
  ) {
    release = { precision: 'month', date: `${String(year)}-${pad(month)}-01` };
  } else if (format === 2 && year !== null) {
    release = { precision: 'year', date: `${String(year)}-01-01` };
  } else if (
    format !== undefined &&
    format >= 3 &&
    format <= 6 &&
    year !== null
  ) {
    release = { precision: 'quarter', date: quarterStart(year, format - 2) };
  }
  if (release === null) return null;
  const valid = validateRelease(release);
  return valid.ok ? valid.value : null;
}

/** The catalog platforms the game exists on. */
function platformKeys(game: RawGame): ReadonlySet<PlatformKey> {
  return new Set(
    (game.platforms ?? []).flatMap((id) => {
      const key = platformKeyFromIgdb(id);
      return key === null ? [] : [key];
    }),
  );
}

/** The readable release records of each catalog platform. */
function releaseEntries(
  game: RawGame,
): ReadonlyMap<PlatformKey, ReleaseEntry[]> {
  const keys = platformKeys(game);
  const entries = new Map<PlatformKey, ReleaseEntry[]>();
  for (const raw of game.release_dates ?? []) {
    const key =
      raw.platform === undefined ? null : platformKeyFromIgdb(raw.platform);
    const release = toRelease(raw);
    if (key === null || release === null || !keys.has(key)) continue;
    const entry = {
      release,
      region: raw.release_region?.region ?? null,
      status: raw.status?.name ?? null,
    };
    entries.set(key, [...(entries.get(key) ?? []), entry]);
  }
  return entries;
}

/** Release, cover and genres of a game: the same for the search and for one game (R27). */
function toCommonData(
  game: RawGame,
): Omit<IgdbGameData, 'releasesByOrigin' | 'playtime'> {
  const releases: IgdbGameData['releases'] = {};
  for (const [key, found] of releaseEntries(game)) {
    const picked = pickRelease(found);
    if (picked !== null) {
      releases[key] = { ...picked.release, origin: picked.origin };
    }
  }
  return {
    coverUrl:
      game.cover === undefined
        ? null
        : `${COVER_URL}/${game.cover.image_id}.jpg`,
    genres: genreKeysFromIgdb(game.genres ?? []),
    releases,
  };
}

/** One game, also with the release of each origin (R28), which the search does not send. */
function toGameData(game: RawGame): IgdbGameData {
  const byOrigin: IgdbGameData['releasesByOrigin'] = {};
  for (const [key, found] of releaseEntries(game)) {
    const releases = releasesByOrigin(found);
    if (Object.keys(releases).length > 0) byOrigin[key] = releases;
  }
  return {
    ...toCommonData(game),
    releasesByOrigin: byOrigin,
    playtime: { status: 'ok', main: null, mainExtra: null },
  };
}

function toResult(game: RawGame): GameSearchResult {
  const keys = platformKeys(game);
  return {
    igdbId: game.id,
    title: game.name,
    year:
      game.first_release_date === undefined
        ? null
        : new Date(game.first_release_date * 1000).getUTCFullYear(),
    platforms: PLATFORM_CATALOG.filter((item) => keys.has(item.key)).map(
      (item) => item.key,
    ),
    ...toCommonData(game),
  };
}

async function postQuery(
  clientId: string,
  token: string,
  body: string,
): Promise<Response> {
  return fetch(IGDB_URL, {
    method: 'POST',
    headers: {
      'client-id': clientId,
      authorization: `Bearer ${token}`,
      accept: 'application/json',
      'content-type': 'text/plain',
    },
    body,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/** Sends an Apicalypse query with the token, renewing it once if refused (S4). */
async function queryGames(
  body: string,
): Promise<Result<RawGame[], 'source-down'>> {
  const clientId = env.TWITCH_CLIENT_ID;
  const clientSecret = env.TWITCH_CLIENT_SECRET;
  if (clientId === undefined || clientSecret === undefined) {
    return down('missing TWITCH_CLIENT_ID or TWITCH_CLIENT_SECRET');
  }
  try {
    let token = await twitchToken(clientId, clientSecret, false);
    if (!token.ok) return token;
    let response = await postQuery(clientId, token.value, body);
    if (response.status === 401) {
      // S4: the token may have been revoked; renew once and repeat.
      token = await twitchToken(clientId, clientSecret, true);
      if (!token.ok) return token;
      response = await postQuery(clientId, token.value, body);
    }
    if (!response.ok) {
      return down(`query answered ${String(response.status)}`);
    }
    const parsed = rawResponseSchema.safeParse(await response.json());
    if (!parsed.success) {
      return down('unexpected query response', parsed.error.message);
    }
    return { ok: true, value: parsed.data };
  } catch (error) {
    const timedOut =
      error instanceof DOMException && error.name === 'TimeoutError';
    return down(timedOut ? 'query timed out' : 'query failed', error);
  }
}

/**
 * Searches IGDB by title, restricted to the platform's IGDB ids when one is
 * given (S3). At most 20 results, in IGDB order.
 */
export async function searchIgdb(
  text: string,
  platform: PlatformKey | null,
): Promise<Result<GameSearchResult[], 'source-down'>> {
  const found = await queryGames(queryBody(text, platform));
  if (!found.ok) return found;
  return { ok: true, value: found.value.slice(0, RESULTS_MAX).map(toResult) };
}

/** Cover, genres and releases of one game; `not-found` when IGDB has no such id (F05 S2). */
export async function fetchIgdbGame(
  igdbId: number,
): Promise<Result<IgdbGameData, 'source-down' | 'not-found'>> {
  const found = await queryGames(
    `fields ${FIELDS}; where id = ${String(igdbId)}; limit 1;`,
  );
  if (!found.ok) return found;
  const [game] = found.value;
  return game === undefined
    ? { ok: false, reason: 'not-found' }
    : { ok: true, value: toGameData(game) };
}
