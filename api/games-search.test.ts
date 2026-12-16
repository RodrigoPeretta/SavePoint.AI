import { HttpResponse, delay, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import searchZelda from '../tests/fixtures/igdb/search-zelda.json';
import token from '../tests/fixtures/igdb/token.json';
import { server } from '../tests/support/msw-server';

const SUPABASE_URL = 'http://supabase.test';
const AUTH_URL = `${SUPABASE_URL}/auth/v1/user`;
const TWITCH_URL = 'https://id.twitch.tv/oauth2/token';
const IGDB_URL = 'https://api.igdb.com/v4/games';

interface Handler {
  GET: (request: Request) => Promise<Response>;
}

async function loadHandler(twitch = true): Promise<Handler> {
  vi.resetModules();
  vi.stubEnv('SUPABASE_URL', SUPABASE_URL);
  vi.stubEnv('SUPABASE_ANON_KEY', 'anon-key-for-tests');
  vi.stubEnv('TWITCH_CLIENT_ID', twitch ? 'test-client-id' : undefined);
  vi.stubEnv('TWITCH_CLIENT_SECRET', twitch ? 'test-client-secret' : undefined);
  return import('./games-search');
}

function search(
  handler: Handler,
  query: string,
  authorization: string | null = 'Bearer sessao-valida',
): Promise<Response> {
  const headers = new Headers();
  if (authorization !== null) headers.set('authorization', authorization);
  return handler.GET(
    new Request(`http://localhost/api/games-search?${query}`, { headers }),
  );
}

interface Calls {
  twitch: number;
  igdb: number;
  igdbBodies: string[];
  igdbHeaders: Headers[];
}

/** Token accepted by Auth, Twitch answers `token.json`, IGDB answers `search-zelda.json`. */
function happyPath(): Calls {
  const calls: Calls = { twitch: 0, igdb: 0, igdbBodies: [], igdbHeaders: [] };
  server.use(
    http.get(AUTH_URL, () => HttpResponse.json({ id: 'user-1' })),
    http.post(TWITCH_URL, () => {
      calls.twitch += 1;
      return HttpResponse.json(token);
    }),
    http.post(IGDB_URL, async ({ request }) => {
      calls.igdb += 1;
      calls.igdbBodies.push(await request.text());
      calls.igdbHeaders.push(request.headers);
      return HttpResponse.json(searchZelda);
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

// covers API-SEARCH-01 (S1)
describe('GET /api/games-search: sessão', () => {
  it('sem Authorization responde 401 unauthorized sem chamar Twitch nem IGDB', async () => {
    const calls = happyPath();

    const response = await search(await loadHandler(), 'q=zelda', null);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ reason: 'unauthorized' });
    expect(calls.twitch).toBe(0);
    expect(calls.igdb).toBe(0);
  });

  // covers API-SEARCH-02 (S1)
  it('token recusado pelo Auth responde 401 unauthorized sem chamar o IGDB', async () => {
    const calls = happyPath();
    server.use(
      http.get(AUTH_URL, () =>
        HttpResponse.json({ message: 'invalid' }, { status: 401 }),
      ),
    );

    const response = await search(
      await loadHandler(),
      'q=zelda',
      'Bearer invalido',
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ reason: 'unauthorized' });
    expect(calls.igdb).toBe(0);
  });

  it('confirma o token da sessão no Auth com a chave pública (adicionar-jogo/TD-01)', async () => {
    const calls = happyPath();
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

    await search(await loadHandler(), 'q=zelda', 'Bearer sessao-valida');

    expect(received).toEqual({
      authorization: 'Bearer sessao-valida',
      apikey: 'anon-key-for-tests',
    });
    expect(calls.igdb).toBe(1);
  });
});

// covers API-SEARCH-03 (S1, S2, S3)
describe('GET /api/games-search: busca filtrada', () => {
  it('S3: o corpo enviado ao IGDB tem busca, tipos de jogo, ids da plataforma e limite 20, com Client-ID e token Twitch', async () => {
    const calls = happyPath();

    await search(await loadHandler(), 'q=zelda&platform=switch');

    const body = calls.igdbBodies[0] ?? '';
    expect(body).toMatch(/search\s+"zelda"/);
    expect(body).toMatch(/game_type\s*=\s*\(0,\s*4,\s*8,\s*9,\s*10,\s*11\)/);
    expect(body).toMatch(/platforms\s*=\s*\(130\)/);
    expect(body).toMatch(/limit\s+20/);
    expect(calls.igdbHeaders[0]?.get('client-id')).toBe('test-client-id');
    expect(calls.igdbHeaders[0]?.get('authorization')).toBe(
      `Bearer ${token.access_token}`,
    );
  });

  it('sem platform a busca não restringe a plataforma', async () => {
    const calls = happyPath();

    await search(await loadHandler(), 'q=zelda');

    expect(calls.igdbBodies[0]).not.toMatch(/platforms\s*=\s*\(/);
  });

  it('S3: Celular busca como Android e iOS (34 e 39)', async () => {
    const calls = happyPath();

    await search(await loadHandler(), 'q=zelda&platform=mobile');

    expect(calls.igdbBodies[0]).toMatch(/platforms\s*=\s*\(34,\s*39\)/);
  });

  it('as aspas do texto da busca são escapadas', async () => {
    const calls = happyPath();

    await search(await loadHandler(), `q=${encodeURIComponent('say "hi"')}`);

    expect(calls.igdbBodies[0]).toContain('search "say \\"hi\\""');
  });

  it('S1, S2: responde 200 com os resultados no contrato, na ordem do IGDB', async () => {
    happyPath();

    const response = await search(
      await loadHandler(),
      'q=zelda&platform=switch',
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      results: Record<string, unknown>[];
    };
    expect(body.results.map((r) => r.igdbId)).toEqual([1001, 2002, 3003]);

    const [tears, remake, maker] = body.results;
    expect(tears).toEqual({
      igdbId: 1001,
      title: 'The Legend of Zelda: Tears of the Kingdom',
      year: 2023,
      coverUrl:
        'https://images.igdb.com/igdb/image/upload/t_cover_big/co5vmg.jpg',
      platforms: ['switch', 'ps5'],
      genres: ['adventure', 'rpg'],
      releases: {
        switch: { precision: 'day', date: '2023-05-12', origin: 'unspecified' },
        ps5: { precision: 'month', date: '2023-09-01', origin: 'unspecified' },
      },
    });
    expect(remake).toMatchObject({
      igdbId: 2002,
      coverUrl: null,
      year: null,
      platforms: ['3ds'],
      genres: [],
    });
    expect(maker).toMatchObject({
      igdbId: 3003,
      year: 2025,
      platforms: ['switch', 'switch2', 'ps5'],
      genres: ['strategy'],
      releases: {
        switch: {
          precision: 'year',
          date: '2025-01-01',
          origin: 'unspecified',
        },
        ps5: {
          precision: 'quarter',
          date: '2026-07-01',
          origin: 'unspecified',
        },
        switch2: { precision: 'tbd', date: null, origin: 'unspecified' },
      },
    });
  });

  it('S1: no máximo 20 resultados', async () => {
    happyPath();
    const many = Array.from({ length: 25 }, (_, index) => ({
      id: 5000 + index,
      name: `Zelda ${String(index)}`,
    }));
    server.use(http.post(IGDB_URL, () => HttpResponse.json(many)));

    const response = await search(await loadHandler(), 'q=zelda');

    const body = (await response.json()) as { results: unknown[] };
    expect(body.results.length).toBeLessThanOrEqual(20);
  });
});

// covers API-SEARCH-04 (S1)
describe('GET /api/games-search: parâmetros inválidos', () => {
  it('q curto (aparado) ou com 101 caracteres responde 400 invalid-query', async () => {
    const calls = happyPath();
    const handler = await loadHandler();

    for (const q of [' z ', 'x'.repeat(101)]) {
      const response = await search(handler, `q=${encodeURIComponent(q)}`);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ reason: 'invalid-query' });
    }
    expect(calls.igdb).toBe(0);
  });

  it('q com 2 e com 100 caracteres é aceito (limites)', async () => {
    happyPath();
    const handler = await loadHandler();

    expect((await search(handler, 'q=ab')).status).toBe(200);
    expect((await search(handler, `q=${'x'.repeat(100)}`)).status).toBe(200);
  });

  it('platform fora do catálogo responde 400 invalid-platform', async () => {
    const calls = happyPath();

    const response = await search(
      await loadHandler(),
      'q=zelda&platform=gameboy',
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ reason: 'invalid-platform' });
    expect(calls.igdb).toBe(0);
  });
});

// covers API-SEARCH-05 (S1, S18)
describe('GET /api/games-search: IGDB indisponível', () => {
  async function expectSourceDown(response: Response): Promise<void> {
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ reason: 'source-down' });
    expect(warned()).toContain('igdb');
  }

  it('(a) IGDB responde 500: 503 source-down e console.warn com a fonte', async () => {
    happyPath();
    server.use(
      http.post(IGDB_URL, () => new HttpResponse(null, { status: 500 })),
    );

    await expectSourceDown(await search(await loadHandler(), 'q=zelda'));
  });

  it('(b) IGDB não responde em 8 s: 503 source-down e console.warn com a fonte', async () => {
    happyPath();
    server.use(http.post(IGDB_URL, async () => delay('infinite')));

    await expectSourceDown(await search(await loadHandler(), 'q=zelda'));
  }, 20_000);

  it('(c) IGDB responde JSON fora do esquema: 503 source-down e console.warn com a fonte', async () => {
    happyPath();
    server.use(
      http.post(IGDB_URL, () => HttpResponse.json({ unexpected: true })),
    );

    await expectSourceDown(await search(await loadHandler(), 'q=zelda'));
  });

  it('(d) sem as credenciais Twitch: 503 source-down, console.warn e nenhuma chamada ao Twitch', async () => {
    const calls = happyPath();

    await expectSourceDown(await search(await loadHandler(false), 'q=zelda'));
    expect(calls.twitch).toBe(0);
    expect(calls.igdb).toBe(0);
  });

  it('o Twitch recusando as credenciais também é 503 source-down', async () => {
    happyPath();
    server.use(
      http.post(TWITCH_URL, () => new HttpResponse(null, { status: 400 })),
    );

    await expectSourceDown(await search(await loadHandler(), 'q=zelda'));
  });
});

// covers API-SEARCH-06 (S4)
describe('GET /api/games-search: token Twitch', () => {
  it('S4: reutiliza o token em cache e renova uma vez depois de um 401 do IGDB', async () => {
    let twitchCalls = 0;
    let rejectFirstToken = false;
    server.use(
      http.get(AUTH_URL, () => HttpResponse.json({ id: 'user-1' })),
      http.post(TWITCH_URL, () => {
        twitchCalls += 1;
        return HttpResponse.json({
          ...token,
          access_token: `twitch-token-${String(twitchCalls)}`,
        });
      }),
      http.post(IGDB_URL, ({ request }) => {
        const bearer = request.headers.get('authorization');
        if (rejectFirstToken && bearer === 'Bearer twitch-token-1') {
          return new HttpResponse(null, { status: 401 });
        }
        return HttpResponse.json(searchZelda);
      }),
    );
    const handler = await loadHandler();

    expect((await search(handler, 'q=zelda')).status).toBe(200);
    expect((await search(handler, 'q=zelda')).status).toBe(200);
    expect(twitchCalls).toBe(1);

    rejectFirstToken = true;
    const third = await search(handler, 'q=zelda');

    expect(third.status).toBe(200);
    expect(twitchCalls).toBe(2);
  });
});

// covers API-HEALTH-02 (S18): health does not need the Twitch variables
describe('health sem as variáveis Twitch', () => {
  it('o módulo carrega e responde 200 sem TWITCH_CLIENT_ID e TWITCH_CLIENT_SECRET', async () => {
    vi.resetModules();
    vi.stubEnv('SUPABASE_URL', SUPABASE_URL);
    vi.stubEnv('SUPABASE_ANON_KEY', 'anon-key-for-tests');
    vi.stubEnv('TWITCH_CLIENT_ID', undefined);
    vi.stubEnv('TWITCH_CLIENT_SECRET', undefined);
    server.use(
      http.post(`${SUPABASE_URL}/rest/v1/rpc/health`, () =>
        HttpResponse.json('ok'),
      ),
    );
    const health = await import('./health');

    const response = await health.GET(
      new Request('http://localhost/api/health'),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ app: 'ok', db: 'ok' });
  });
});
