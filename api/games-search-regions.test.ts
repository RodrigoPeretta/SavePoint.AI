import { HttpResponse, http } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import gameRegions from '../tests/fixtures/igdb/game-regions.json';
import token from '../tests/fixtures/igdb/token.json';
import { server } from '../tests/support/msw-server';

const SUPABASE_URL = 'http://supabase.test';
const IGDB_URL = 'https://api.igdb.com/v4/games';

afterEach(() => {
  vi.unstubAllEnvs();
});

// covers API-SEARCH-01 (R27)
describe('GET /api/games-search: a busca usa a mesma ordem de regiões', () => {
  it('R27: o lançamento do Switch e a origem são os do Brasil, como em /api/game-data', async () => {
    vi.resetModules();
    vi.stubEnv('SUPABASE_URL', SUPABASE_URL);
    vi.stubEnv('SUPABASE_ANON_KEY', 'anon-key-for-tests');
    vi.stubEnv('TWITCH_CLIENT_ID', 'test-client-id');
    vi.stubEnv('TWITCH_CLIENT_SECRET', 'test-client-secret');
    let body = '';
    server.use(
      http.get(`${SUPABASE_URL}/auth/v1/user`, () =>
        HttpResponse.json({ id: 'user-1' }),
      ),
      http.post('https://id.twitch.tv/oauth2/token', () =>
        HttpResponse.json(token),
      ),
      http.post(IGDB_URL, async ({ request }) => {
        body = await request.text();
        return HttpResponse.json(gameRegions);
      }),
    );
    const handler = await import('./games-search');

    const response = await handler.GET(
      new Request('http://localhost/api/games-search?q=zelda', {
        headers: { authorization: 'Bearer sessao-valida' },
      }),
    );

    expect(response.status).toBe(200);
    const result = (await response.json()) as {
      results: { releases: Record<string, unknown> }[];
    };
    expect(result.results[0]?.releases.switch).toEqual({
      precision: 'day',
      date: '2027-03-15',
      origin: 'brazil',
    });
    expect(body).toContain('release_dates.release_region.region');
    expect(body).toContain('release_dates.status.name');
  });
});
