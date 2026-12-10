import { HttpResponse, http } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import token from '../../../tests/fixtures/igdb/token.json';
import { server } from '../../../tests/support/msw-server';
import type { searchIgdb as SearchIgdbFn } from './igdb';

const TWITCH_URL = 'https://id.twitch.tv/oauth2/token';
const IGDB_URL = 'https://api.igdb.com/v4/games';

type SearchIgdb = typeof SearchIgdbFn;

async function loadSearch(): Promise<SearchIgdb> {
  vi.resetModules();
  vi.stubEnv('SUPABASE_URL', 'http://supabase.test');
  vi.stubEnv('SUPABASE_ANON_KEY', 'anon-key-for-tests');
  vi.stubEnv('TWITCH_CLIENT_ID', 'test-client-id');
  vi.stubEnv('TWITCH_CLIENT_SECRET', 'test-client-secret');
  return (await import('./igdb')).searchIgdb;
}

function captureBodies(): string[] {
  const bodies: string[] = [];
  server.use(
    http.post(TWITCH_URL, () => HttpResponse.json(token)),
    http.post(IGDB_URL, async ({ request }) => {
      bodies.push(await request.text());
      return HttpResponse.json([]);
    }),
  );
  return bodies;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

// Regression for review finding R-SEC-01: the search text goes into an
// Apicalypse string literal, so control characters must not reach it.
describe('searchIgdb: texto da busca no literal Apicalypse', () => {
  it('troca quebras de linha e caracteres de controle por espaço', async () => {
    const bodies = captureBodies();
    const searchIgdb = await loadSearch();

    const result = await searchIgdb('zel\nda\r\t\u0000;\u007ffields *', null);

    expect(result.ok).toBe(true);
    const body = bodies[0] ?? '';
    // eslint-disable-next-line no-control-regex -- asserting their absence
    expect(body).not.toMatch(/[\u0000-\u001f\u007f]/);
    expect(body).toContain('search "zel da ; fields *";');
  });

  it('continua escapando barra invertida e aspas', async () => {
    const bodies = captureBodies();
    const searchIgdb = await loadSearch();

    await searchIgdb('a\\b "c"', null);

    expect(bodies[0]).toContain('search "a\\\\b \\"c\\"";');
  });
});
