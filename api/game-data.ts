import type {
  GameDataErrorReason,
  GameDataResponse,
} from '../shared/game-data.js';
import { requireUser } from './_lib/auth.js';
import { json } from './_lib/http.js';
import { fetchIgdbGame } from './_lib/sources/igdb.js';

function refuse(reason: GameDataErrorReason, status: number): Response {
  return json({ reason }, status);
}

/** A positive integer written in plain digits, or `null`. */
function positiveInteger(text: string | null): number | null {
  if (text === null || !/^[1-9]\d*$/.test(text)) return null;
  const value = Number(text);
  return Number.isSafeInteger(value) ? value : null;
}

/**
 * GET /api/game-data?igdbId=<n> (F05 S1): what the sources know about a game
 * already registered. Only for a live session, checked before anything else;
 * then the id. 200 with the status of each source, even when it failed (A5),
 * 400 for a bad id, 401 without a session.
 */
export async function GET(request: Request): Promise<Response> {
  const user = await requireUser(request);
  if (!user.ok) return refuse('unauthorized', 401);

  const igdbId = positiveInteger(
    new URL(request.url).searchParams.get('igdbId'),
  );
  if (igdbId === null) return refuse('invalid-id', 400);

  const igdb = await fetchIgdbGame(igdbId);
  const body: GameDataResponse = {
    sources: {
      igdb: igdb.ok
        ? { status: 'ok', data: igdb.value }
        : { status: 'failed', reason: igdb.reason },
      metacritic: { status: 'skipped' },
      hltb: { status: 'skipped' },
    },
  };
  return json(body);
}
