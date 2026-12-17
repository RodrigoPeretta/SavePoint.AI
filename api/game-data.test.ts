import { HttpResponse, delay, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import gameRegions from '../tests/fixtures/igdb/game-regions.json';
import timeToBeat from '../tests/fixtures/igdb/time-to-beat.json';
import token from '../tests/fixtures/igdb/token.json';
import { gameDataResponseSchema } from '../shared/game-data';
import { server } from '../tests/support/msw-server';
import { routeSites } from '../tests/support/source-mocks';

const SUPABASE_URL = 'http://supabase.test';
const AUTH_URL = `${SUPABASE_URL}/auth/v1/user`;
const TWITCH_URL = 'https://id.twitch.tv/oauth2/token';
const IGDB_URL = 'https://api.igdb.com/v4/games';
const TIME_URL = 'https://api.igdb.com/v4/game_time_to_beats';

interface Handler {
  GET: (request: Request) => Promise<Response>;
}

async function loadHandler(twitch = true): Promise<Handler> {
  vi.resetModules();
  vi.stubEnv('SUPABASE_URL', SUPABASE_URL);
  vi.stubEnv('SUPABASE_ANON_KEY', 'anon-key-for-tests');
  vi.stubEnv('TWITCH_CLIENT_ID', twitch ? 'test-client-id' : undefined);
  vi.stubEnv('TWITCH_CLIENT_SECRET', twitch ? 'test-client-secret' : undefined);
  return import('./game-data');
}

function getData(
  handler: Handler,
  query: string,
  authorization: string | null = 'Bearer sessao-valida',
): Promise<Response> {
  const headers = new Headers();
  if (authorization !== null) headers.set('authorization', authorization);
  return handler.GET(
    new Request(`http://localhost/api/game-data?${query}`, { headers }),
  );
}

interface Calls {
  twitch: number;
  igdb: number;
  igdbBodies: string[];
}

/**
 * Token accepted by Auth, Twitch answers `token.json`, IGDB answers
 * `game-regions.json` and `time-to-beat.json`; the sites (F06) have no page for
 * the game, which these F05 tests do not look at.
 */
function happyPath(): Calls {
  const calls: Calls = { twitch: 0, igdb: 0, igdbBodies: [] };
  routeSites({});
  server.use(
    http.post(TIME_URL, () => HttpResponse.json(timeToBeat)),
    http.get(AUTH_URL, () => HttpResponse.json({ id: 'user-1' })),
    http.post(TWITCH_URL, () => {
      calls.twitch += 1;
      return HttpResponse.json(token);
    }),
    http.post(IGDB_URL, async ({ request }) => {
      calls.igdb += 1;
      calls.igdbBodies.push(await request.text());
      return HttpResponse.json(gameRegions);
    }),
  );
  return calls;
}

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function warned(): string {
  return warn.mock.calls
    .flat()
    .map((part: unknown) => String(part))
    .join(' ')
    .toLowerCase();
}

/** IGDB down with nothing stored: the sites have no name to search for (F06 S2). */
const SOURCE_DOWN = {
  sources: {
    igdb: { status: 'failed', reason: 'source-down' },
    metacritic: { status: 'skipped' },
    hltb: { status: 'skipped' },
  },
};

// covers API-DATA-01 (S1, S2, R27)
describe('GET /api/game-data: dados do IGDB pela ordem de regiões', () => {
  it('R27: 200 com capa, gêneros e o lançamento do Switch do Brasil, com a origem', async () => {
    happyPath();

    const response = await getData(await loadHandler(), 'igdbId=1001');

    expect(response.status).toBe(200);
    const body = (await response.json()) as { sources: { igdb: unknown } };
    expect(body.sources.igdb).toEqual({
      status: 'ok',
      data: {
        coverUrl:
          'https://images.igdb.com/igdb/image/upload/t_cover_big/co5vmg.jpg',
        genres: ['adventure', 'rpg'],
        releases: {
          switch: { precision: 'day', date: '2027-03-15', origin: 'brazil' },
        },
        releasesByOrigin: {
          switch: {
            brazil: { precision: 'day', date: '2027-03-15' },
            worldwide: { precision: 'day', date: '2027-05-20' },
            europe: { precision: 'day', date: '2027-04-10' },
            japan: { precision: 'day', date: '2027-02-01' },
          },
        },
        playtime: { status: 'ok', main: 20.2, mainExtra: 30.7 },
      },
    });
  });

  it('R27: plataforma sem registro legível (só um cancelado) não aparece em releases', async () => {
    happyPath();

    const response = await getData(await loadHandler(), 'igdbId=1001');

    const body = (await response.json()) as {
      sources: { igdb: { data: { releases: Record<string, unknown> } } };
    };
    expect(Object.keys(body.sources.igdb.data.releases)).toEqual(['switch']);
  });

  it('R28: completo e antecipado da mesma região vêm separados; vários registros da mesma origem se desempatam pela R27', async () => {
    happyPath();
    const at = (date: string): object => ({
      platform: 130,
      date_format: 0,
      date: Date.parse(date) / 1000,
      release_region: { region: 'Worldwide' },
    });
    server.use(
      http.post(IGDB_URL, () =>
        HttpResponse.json([
          {
            id: 1001,
            name: 'Jogo',
            platforms: [130],
            release_dates: [
              { ...at('2027-11-20'), status: { name: 'Full Release' } },
              { ...at('2027-10-05'), status: { name: 'Full Release' } },
              {
                platform: 130,
                date_format: 2,
                y: 2027,
                release_region: { region: 'Worldwide' },
              },
              { ...at('2027-04-02'), status: { name: 'Early Access' } },
              { ...at('2027-03-15'), status: { name: 'Early Access' } },
            ],
          },
        ]),
      ),
    );

    const response = await getData(await loadHandler(), 'igdbId=1001');

    const { igdb } = gameDataResponseSchema.parse(
      await response.json(),
    ).sources;
    expect(igdb).toMatchObject({
      status: 'ok',
      data: {
        releases: { switch: { date: '2027-10-05', origin: 'worldwide' } },
      },
    });
    expect(igdb.status === 'ok' && igdb.data.releasesByOrigin).toEqual({
      switch: {
        worldwide: { precision: 'day', date: '2027-10-05' },
        'worldwide:early': { precision: 'day', date: '2027-03-15' },
      },
    });
  });

  it('a resposta sem as datas por origem (função ainda não publicada) é aceita', () => {
    const parsed = gameDataResponseSchema.parse({
      sources: {
        igdb: {
          status: 'ok',
          data: { coverUrl: null, genres: [], releases: {} },
        },
      },
    });

    expect(parsed.sources.igdb).toMatchObject({
      data: { releasesByOrigin: {} },
    });
  });

  it('S1: a consulta ao IGDB pede o id 1001, a região e a situação de cada registro', async () => {
    const calls = happyPath();

    await getData(await loadHandler(), 'igdbId=1001');

    expect(calls.igdb).toBe(1);
    const body = calls.igdbBodies[0] ?? '';
    expect(body).toMatch(/where\s+id\s*=\s*\(?\s*1001\s*\)?/);
    expect(body).toContain('release_dates.release_region.region');
    expect(body).toContain('release_dates.status.name');
  });

  it('S1: confirma o token da sessão no Auth com a chave pública', async () => {
    happyPath();
    let received: { authorization: string | null; apikey: string | null } = {
      authorization: null,
      apikey: null,
    };
    server.use(
      http.get(AUTH_URL, ({ request }) => {
        received = {
          authorization: request.headers.get('authorization'),
          apikey: request.headers.get('apikey'),
        };
        return HttpResponse.json({ id: 'user-1' });
      }),
    );

    await getData(await loadHandler(), 'igdbId=1001', 'Bearer sessao-valida');

    expect(received).toEqual({
      authorization: 'Bearer sessao-valida',
      apikey: 'anon-key-for-tests',
    });
  });
});

// covers API-DATA-02 (S2)
describe('GET /api/game-data: IGDB fora do ar, ou sem o jogo', () => {
  async function expectSourceDown(response: Response): Promise<void> {
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(SOURCE_DOWN);
    expect(warned()).toContain('igdb');
    expect(warned()).not.toContain(token.access_token.toLowerCase());
  }

  it('(a) IGDB responde 500: 200 failed source-down e aviso no log com a fonte', async () => {
    happyPath();
    server.use(
      http.post(IGDB_URL, () => new HttpResponse(null, { status: 500 })),
    );

    await expectSourceDown(await getData(await loadHandler(), 'igdbId=1001'));
  });

  it('(b) IGDB não responde em 8 s: 200 failed source-down e aviso no log', async () => {
    happyPath();
    server.use(http.post(IGDB_URL, async () => delay('infinite')));

    await expectSourceDown(await getData(await loadHandler(), 'igdbId=1001'));
  }, 20_000);

  it('(c) IGDB responde fora do formato: 200 failed source-down e aviso no log', async () => {
    happyPath();
    server.use(
      http.post(IGDB_URL, () => HttpResponse.json({ unexpected: true })),
    );

    await expectSourceDown(await getData(await loadHandler(), 'igdbId=1001'));
  });

  it('(d) sem as credenciais Twitch: 200 failed source-down, aviso e nenhuma chamada externa', async () => {
    const calls = happyPath();

    await expectSourceDown(
      await getData(await loadHandler(false), 'igdbId=1001'),
    );
    expect(calls.twitch).toBe(0);
    expect(calls.igdb).toBe(0);
  });

  it('lista vazia (o id não existe mais): 200 failed not-found', async () => {
    happyPath();
    server.use(http.post(IGDB_URL, () => HttpResponse.json([])));

    const response = await getData(await loadHandler(), 'igdbId=1001');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      sources: {
        igdb: { status: 'failed', reason: 'not-found' },
        metacritic: { status: 'skipped' },
        hltb: { status: 'skipped' },
      },
    });
  });
});

// covers API-DATA-04 (S1)
describe('GET /api/game-data: sem sessão ou com id inválido', () => {
  it('sem Authorization responde 401 unauthorized, mesmo com id inválido, sem consultar o IGDB', async () => {
    const calls = happyPath();
    const handler = await loadHandler();

    for (const query of ['igdbId=1001', 'igdbId=abc', '']) {
      const response = await getData(handler, query, null);
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ reason: 'unauthorized' });
    }
    expect(calls.twitch).toBe(0);
    expect(calls.igdb).toBe(0);
  });

  it('token recusado pelo Auth responde 401 unauthorized, mesmo com id inválido', async () => {
    const calls = happyPath();
    server.use(
      http.get(AUTH_URL, () =>
        HttpResponse.json({ message: 'invalid' }, { status: 401 }),
      ),
    );
    const handler = await loadHandler();

    for (const query of ['igdbId=1001', 'igdbId=0']) {
      const response = await getData(handler, query, 'Bearer invalido');
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ reason: 'unauthorized' });
    }
    expect(calls.igdb).toBe(0);
  });

  it('com sessão, igdbId ausente, 0, -1, 1.5 ou abc responde 400 invalid-id sem consultar o IGDB', async () => {
    const calls = happyPath();
    const handler = await loadHandler();

    for (const query of [
      '',
      'igdbId=0',
      'igdbId=-1',
      'igdbId=1.5',
      'igdbId=abc',
    ]) {
      const response = await getData(handler, query);
      expect(response.status, query).toBe(400);
      expect(await response.json(), query).toEqual({ reason: 'invalid-id' });
    }
    expect(calls.twitch).toBe(0);
    expect(calls.igdb).toBe(0);
  });

  it('igdbId 1 (o menor inteiro positivo) é aceito', async () => {
    const calls = happyPath();

    const response = await getData(await loadHandler(), 'igdbId=1');

    expect(response.status).toBe(200);
    expect(calls.igdb).toBe(1);
  });
});
