import { HttpResponse, delay, http } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import gameHades from '../../../tests/fixtures/igdb/game-hades.json';
import timeToBeat from '../../../tests/fixtures/igdb/time-to-beat.json';
import token from '../../../tests/fixtures/igdb/token.json';
import { server } from '../../../tests/support/msw-server';
import type {
  fetchIgdbGame as FetchIgdbGameFn,
  searchIgdb as SearchIgdbFn,
} from './igdb';

const TWITCH_URL = 'https://id.twitch.tv/oauth2/token';
const IGDB_URL = 'https://api.igdb.com/v4/games';
const TIME_URL = 'https://api.igdb.com/v4/game_time_to_beats';

type SearchIgdb = typeof SearchIgdbFn;

interface Adapter {
  searchIgdb: SearchIgdb;
  fetchIgdbGame: typeof FetchIgdbGameFn;
}

async function loadAdapter(): Promise<Adapter> {
  vi.resetModules();
  vi.stubEnv('SUPABASE_URL', 'http://supabase.test');
  vi.stubEnv('SUPABASE_ANON_KEY', 'anon-key-for-tests');
  vi.stubEnv('TWITCH_CLIENT_ID', 'test-client-id');
  vi.stubEnv('TWITCH_CLIENT_SECRET', 'test-client-secret');
  return import('./igdb');
}

async function loadSearch(): Promise<SearchIgdb> {
  return (await loadAdapter()).searchIgdb;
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
  vi.restoreAllMocks();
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

// Regression for review finding R-CODE-02 (F06 S5): one after the other, the
// two queries could take longer than the app waits.
describe('fetchIgdbGame: jogo e tempo em paralelo', () => {
  /** Twitch gives `twitch-token-1`, `-2`...; returns how many were asked. */
  function countTokens(): () => number {
    let asked = 0;
    server.use(
      http.post(TWITCH_URL, () => {
        asked += 1;
        return HttpResponse.json({
          ...token,
          access_token: `twitch-token-${String(asked)}`,
        });
      }),
    );
    return () => asked;
  }

  it('S5: o tempo é pedido sem esperar a resposta do jogo, com um token só', async () => {
    const tokens = countTokens();
    const events: string[] = [];
    let timeAsked: () => void = () => undefined;
    const asked = new Promise<void>((resolve) => {
      timeAsked = resolve;
    });
    server.use(
      http.post(IGDB_URL, async () => {
        await Promise.race([asked, delay(1_000)]);
        events.push('game answered');
        return HttpResponse.json(gameHades);
      }),
      http.post(TIME_URL, () => {
        events.push('time asked');
        timeAsked();
        return HttpResponse.json(timeToBeat);
      }),
    );

    const found = await (await loadAdapter()).fetchIgdbGame(113112);

    expect(events).toEqual(['time asked', 'game answered']);
    expect(found).toMatchObject({
      ok: true,
      value: {
        data: { playtime: { status: 'ok', main: 20.2, mainExtra: 30.7 } },
      },
    });
    expect(tokens()).toBe(1);
  });

  it.each([
    ['juntos', 0],
    ['com o segundo depois da renovação', 200],
  ])(
    'S4: dois 401 do mesmo token, %s, renovam uma vez só e as duas consultas se repetem',
    async (_label, timeDelay) => {
      const tokens = countTokens();
      const refused = (request: Request): boolean =>
        request.headers.get('authorization') === 'Bearer twitch-token-1';
      server.use(
        http.post(IGDB_URL, ({ request }) =>
          refused(request)
            ? new HttpResponse(null, { status: 401 })
            : HttpResponse.json(gameHades),
        ),
        http.post(TIME_URL, async ({ request }) => {
          if (!refused(request)) return HttpResponse.json(timeToBeat);
          await delay(timeDelay);
          return new HttpResponse(null, { status: 401 });
        }),
      );

      const found = await (await loadAdapter()).fetchIgdbGame(113112);

      expect(found).toMatchObject({
        ok: true,
        value: { data: { playtime: { status: 'ok' } } },
      });
      expect(tokens()).toBe(2);
    },
  );

  it('F05 S2: jogo que não existe continua not-found, mesmo com o tempo em falha', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    countTokens();
    server.use(
      http.post(IGDB_URL, () => HttpResponse.json([])),
      http.post(TIME_URL, async () => {
        await delay(50);
        return new HttpResponse(null, { status: 500 });
      }),
    );

    const found = await (await loadAdapter()).fetchIgdbGame(1);

    expect(found).toEqual({ ok: false, reason: 'not-found' });
  });
});
