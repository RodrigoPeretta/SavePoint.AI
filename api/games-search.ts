import {
  QUERY_MAX,
  QUERY_MIN,
  type GameSearchErrorReason,
  type GameSearchResponse,
} from '../shared/games-search.js';
import { isPlatformKey } from '../src/domain/platforms/catalog.js';
import { requireUser } from './_lib/auth.js';
import { json } from './_lib/http.js';
import { searchIgdb } from './_lib/sources/igdb.js';

function refuse(reason: GameSearchErrorReason, status: number): Response {
  return json({ reason }, status);
}

/**
 * GET /api/games-search?q=<text>&platform=<key> (F03 S1): only for a live
 * session (adicionar-jogo/TD-01), checked before anything else; then the
 * parameters; then IGDB. 200 `{ results }`, 400 for bad parameters, 401 without
 * a session, 503 when IGDB cannot answer.
 */
export async function GET(request: Request): Promise<Response> {
  const user = await requireUser(request);
  if (!user.ok) return refuse('unauthorized', 401);

  const params = new URL(request.url).searchParams;
  const text = (params.get('q') ?? '').trim();
  if (text.length < QUERY_MIN || text.length > QUERY_MAX) {
    return refuse('invalid-query', 400);
  }
  const platform = params.get('platform');
  if (platform !== null && !isPlatformKey(platform)) {
    return refuse('invalid-platform', 400);
  }

  const found = await searchIgdb(text, platform);
  if (!found.ok) return refuse('source-down', 503);
  const body: GameSearchResponse = { results: found.value };
  return json(body);
}
