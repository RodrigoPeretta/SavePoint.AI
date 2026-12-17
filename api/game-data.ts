import type {
  GameDataErrorReason,
  GameDataResponse,
} from '../shared/game-data.js';
import { isMetacriticSlug } from '../src/domain/games/source-match.js';
import { requireUser } from './_lib/auth.js';
import { json } from './_lib/http.js';
import { fetchHowLongToBeat } from './_lib/sources/howlongtobeat.js';
import { fetchIgdbGame } from './_lib/sources/igdb.js';
import { fetchMetacritic } from './_lib/sources/metacritic.js';

const SKIPPED = { status: 'skipped' } as const;

function refuse(reason: GameDataErrorReason, status: number): Response {
  return json({ reason }, status);
}

/** A positive integer written in plain digits, or `null`. */
function positiveInteger(text: string | null): number | null {
  if (text === null || !/^[1-9]\d*$/.test(text)) return null;
  const value = Number(text);
  return Number.isSafeInteger(value) ? value : null;
}

type Site = 'metacritic' | 'hltb';

interface SiteParameters {
  readonly metacritic: string | null;
  readonly hltb: number | null;
  readonly skip: ReadonlySet<Site>;
}

function isSite(text: string): text is Site {
  return text === 'metacritic' || text === 'hltb';
}

/** The optional parameters, or `null` when one is malformed. */
function readParameters(params: URLSearchParams): SiteParameters | null {
  const metacritic = params.get('metacritic');
  if (metacritic !== null && !isMetacriticSlug(metacritic)) return null;
  const hltb = positiveInteger(params.get('hltb'));
  if (hltb === null && params.has('hltb')) return null;
  const skip = params.get('skip')?.split(',') ?? [];
  if (!skip.every(isSite)) return null;
  return { metacritic, hltb, skip: new Set(skip) };
}

/**
 * GET /api/game-data?igdbId=<n>&metacritic=<address>&hltb=<id>&skip=<sites>
 * (F05 S1, F06 S1): what the sources know about a game already registered.
 * `metacritic` and `hltb` are the stored pages; `skip`, the sites not to ask,
 * separated by commas. Only for a live session, checked before anything else;
 * then the parameters. 200 with the status of each source, even when it failed
 * (A5), 400 for a bad parameter, 401 without a session.
 */
export async function GET(request: Request): Promise<Response> {
  const user = await requireUser(request);
  if (!user.ok) return refuse('unauthorized', 401);

  const { searchParams } = new URL(request.url);
  const igdbId = positiveInteger(searchParams.get('igdbId'));
  if (igdbId === null) return refuse('invalid-id', 400);
  const parameters = readParameters(searchParams);
  if (parameters === null) return refuse('invalid-parameter', 400);

  // IGDB first: its name and years are what finds the game on the sites (R37).
  const igdb = await fetchIgdbGame(igdbId);
  const { name, years } = igdb.ok ? igdb.value : { name: null, years: [] };
  const asked = (site: Site): boolean =>
    !parameters.skip.has(site) && (parameters[site] !== null || name !== null);
  const [metacritic, hltb] = await Promise.all([
    asked('metacritic')
      ? fetchMetacritic({ saved: parameters.metacritic, name, years })
      : SKIPPED,
    asked('hltb')
      ? fetchHowLongToBeat({ saved: parameters.hltb, name, years })
      : SKIPPED,
  ]);

  const body: GameDataResponse = {
    sources: {
      igdb: igdb.ok
        ? { status: 'ok', data: igdb.value.data }
        : { status: 'failed', reason: igdb.reason },
      metacritic,
      hltb,
    },
  };
  return json(body);
}
