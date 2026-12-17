import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import gameHades from '../tests/fixtures/igdb/game-hades.json';
import timeToBeat from '../tests/fixtures/igdb/time-to-beat.json';
import token from '../tests/fixtures/igdb/token.json';
import { gameDataResponseSchema } from '../shared/game-data';
import { server } from '../tests/support/msw-server';
import {
  CHALLENGE,
  FORBIDDEN,
  SERVER_ERROR,
  UNREADABLE,
  fixtureText,
  htmlFixture,
  jsonFixture,
  routeSites,
  type SiteAnswer,
  type SiteOptions,
} from '../tests/support/source-mocks';

/**
 * F06 on the function (spec 4.1, 4.3): the two new sources and the IGDB time,
 * with the sites in MSW at the network level (nobody mocks the library).
 * The time of the IGDB is read from `game_time_to_beats`, a second query to
 * the IGDB API (`POST https://api.igdb.com/v4/game_time_to_beats`, with the
 * game id in the `where`); `hastily` is the Main and `normally` the
 * Main + Extra, in seconds.
 */

const SUPABASE_URL = 'http://supabase.test';
const AUTH_URL = `${SUPABASE_URL}/auth/v1/user`;
const TWITCH_URL = 'https://id.twitch.tv/oauth2/token';
const IGDB_URL = 'https://api.igdb.com/v4/games';
const TIME_URL = 'https://api.igdb.com/v4/game_time_to_beats';
const HADES_ID = 113112;
const HOURS_MAIN = 20.2;
const HOURS_MAIN_EXTRA = 30.7;

interface Handler {
  GET: (request: Request) => Promise<Response>;
}

async function loadHandler(): Promise<Handler> {
  vi.resetModules();
  vi.stubEnv('SUPABASE_URL', SUPABASE_URL);
  vi.stubEnv('SUPABASE_ANON_KEY', 'anon-key-for-tests');
  vi.stubEnv('TWITCH_CLIENT_ID', 'test-client-id');
  vi.stubEnv('TWITCH_CLIENT_SECRET', 'test-client-secret');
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

interface IgdbCalls {
  games: number;
  time: number;
}

interface IgdbOptions {
  /** The name IGDB gives the game; the default is the fixture's, "Hades". */
  name?: string;
  gamesStatus?: number;
  timeStatus?: number;
}

/** Auth accepts the token, Twitch answers, IGDB knows Hades and its times. */
function routeIgdb(options: IgdbOptions = {}): IgdbCalls {
  const calls: IgdbCalls = { games: 0, time: 0 };
  const games = gameHades.map((game) => ({
    ...game,
    name: options.name ?? game.name,
  }));
  server.use(
    http.get(AUTH_URL, () => HttpResponse.json({ id: 'user-1' })),
    http.post(TWITCH_URL, () => HttpResponse.json(token)),
    http.post(IGDB_URL, () => {
      calls.games += 1;
      return options.gamesStatus === undefined
        ? HttpResponse.json(games)
        : new HttpResponse(null, { status: options.gamesStatus });
    }),
    http.post(TIME_URL, () => {
      calls.time += 1;
      return options.timeStatus === undefined
        ? HttpResponse.json(timeToBeat)
        : new HttpResponse(null, { status: options.timeStatus });
    }),
  );
  return calls;
}

const HADES_SITES: SiteOptions = {
  hltbSearch: jsonFixture('howlongtobeat/search-hades.json'),
  hltbPages: { 62941: htmlFixture('howlongtobeat/game-page-hades.html') },
  metacritic: { hades: htmlFixture('metacritic/hades.html') },
};

interface Body {
  sources: {
    igdb: { status: string; data?: { playtime?: unknown }; reason?: string };
    metacritic: { status: string; reason?: string; data?: unknown };
    hltb: { status: string; reason?: string; data?: unknown };
  };
}

async function bodyOf(response: Response): Promise<Body> {
  return (await response.json()) as Body;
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

// covers API-PARAM-01 (S1)
describe('GET /api/game-data: sessão e parâmetros novos', () => {
  it('S1: sem sessão responde 401 unauthorized e nenhuma fonte é chamada', async () => {
    const igdb = routeIgdb();
    const sites = routeSites(HADES_SITES);
    const handler = await loadHandler();

    for (const query of [
      'igdbId=1001&hltb=62941&metacritic=hades',
      'igdbId=1001&hltb=abc',
    ]) {
      const response = await getData(handler, query, null);
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ reason: 'unauthorized' });
    }
    expect(igdb).toEqual({ games: 0, time: 0 });
    expect(sites.requests).toEqual([]);
  });

  it.each([
    'hltb=abc',
    'hltb=0',
    'hltb=-3',
    'hltb=1.5',
    'metacritic=../x',
    'metacritic=Hades',
    'metacritic=a/b',
    `metacritic=${'a'.repeat(201)}`,
    'skip=outra',
  ])(
    'S1: %s responde 400 invalid-parameter antes de chamar qualquer fonte',
    async (extra) => {
      const igdb = routeIgdb();
      const sites = routeSites(HADES_SITES);

      const response = await getData(
        await loadHandler(),
        `igdbId=${String(HADES_ID)}&${extra}`,
      );

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ reason: 'invalid-parameter' });
      expect(igdb).toEqual({ games: 0, time: 0 });
      expect(sites.requests).toEqual([]);
    },
  );

  it('S1: igdbId inválido continua 400 invalid-id, com ou sem os outros parâmetros', async () => {
    const igdb = routeIgdb();
    const sites = routeSites(HADES_SITES);
    const handler = await loadHandler();

    for (const query of [
      'igdbId=abc',
      'igdbId=0&hltb=62941&metacritic=hades',
    ]) {
      const response = await getData(handler, query);
      expect(response.status, query).toBe(400);
      expect(await response.json(), query).toEqual({ reason: 'invalid-id' });
    }
    expect(igdb).toEqual({ games: 0, time: 0 });
    expect(sites.requests).toEqual([]);
  });

  it('S1: endereço do Metacritic com letras minúsculas, números, "!" e "-" e um id de 1 em diante são aceitos', async () => {
    routeIgdb();
    routeSites({
      hltbPages: { 1: htmlFixture('howlongtobeat/game-page-hades.html') },
      metacritic: { 'a-1!': htmlFixture('metacritic/hades.html') },
    });

    const response = await getData(
      await loadHandler(),
      `igdbId=${String(HADES_ID)}&metacritic=a-1!&hltb=1&skip=hltb`,
    );

    expect(response.status).toBe(200);
  });
});

// covers API-SOURCE-01 (S1, S2, S3)
describe('GET /api/game-data: primeira consulta, sem identificação', () => {
  it('S1, S2: Metacritic e HowLongToBeat ok com Hades, e o tempo do IGDB em horas com uma casa', async () => {
    routeIgdb();
    routeSites(HADES_SITES);

    const response = await getData(
      await loadHandler(),
      `igdbId=${String(HADES_ID)}`,
    );

    expect(response.status).toBe(200);
    const body = await bodyOf(response);
    expect(body.sources.metacritic).toEqual({
      status: 'ok',
      data: {
        slug: 'hades',
        overall: 93,
        platforms: { pc: 93, switch: 92 },
      },
    });
    expect(body.sources.hltb).toEqual({
      status: 'ok',
      data: { id: 62941, main: 23.6, mainExtra: 48.7 },
    });
    expect(body.sources.igdb.status).toBe('ok');
    expect(body.sources.igdb.data?.playtime).toEqual({
      status: 'ok',
      main: HOURS_MAIN,
      mainExtra: HOURS_MAIN_EXTRA,
    });
    expect(gameDataResponseSchema.safeParse(body).success).toBe(true);
  });

  it('S3: procura pelo nome do IGDB e todas as requisições aos sites se identificam como SavePoint', async () => {
    routeIgdb();
    const sites = routeSites(HADES_SITES);

    await getData(await loadHandler(), `igdbId=${String(HADES_ID)}`);

    expect(sites.requests.length).toBeGreaterThanOrEqual(2);
    for (const request of sites.requests) {
      expect(request.userAgent, request.url).toMatch(/^SavePoint/);
      expect(request.userAgent, request.url).not.toMatch(/mozilla|chrome/i);
    }
    const [search] = sites.of('search');
    const payload = JSON.parse(search?.body ?? '{}') as {
      searchTerms?: string[];
    };
    expect(payload.searchTerms).toEqual(['Hades']);
  });

  it('S3: a busca do Metacritic nunca é usada: só a página /game/<endereço>/', async () => {
    routeIgdb();
    const sites = routeSites(HADES_SITES);

    await getData(await loadHandler(), `igdbId=${String(HADES_ID)}`);

    expect(sites.of('metacritic-search')).toEqual([]);
    expect(sites.paths()).toContain('/game/hades/');
  });

  it('R35: página só com nota geral e cartões "tbd" dá a nota geral e nenhuma plataforma', async () => {
    routeIgdb();
    routeSites({
      ...HADES_SITES,
      metacritic: {
        hades: htmlFixture('metacritic/hades-overall-only.html'),
      },
    });

    const body = await bodyOf(
      await getData(await loadHandler(), `igdbId=${String(HADES_ID)}`),
    );

    expect(body.sources.metacritic).toEqual({
      status: 'ok',
      data: { slug: 'hades', overall: 82, platforms: {} },
    });
  });

  it('R37: o ano do IGDB que vale é o de qualquer lançamento (acesso antecipado em 2018, completo em 2020)', async () => {
    routeIgdb();
    routeSites(HADES_SITES);

    const body = await bodyOf(
      await getData(await loadHandler(), `igdbId=${String(HADES_ID)}`),
    );

    expect(body.sources.hltb).toMatchObject({
      status: 'ok',
      data: { id: 62941 },
    });
  });

  it('R37: nome igual com ano a 2 ou mais de distância não é aceito', async () => {
    routeIgdb();
    routeSites({
      ...HADES_SITES,
      hltbSearch: {
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [
            {
              game_id: 5555,
              game_name: 'Hades',
              game_alias: '',
              game_type: 'game',
              comp_lvl_sp: 1,
              comp_main: 36000,
              comp_plus: 72000,
              release_world: 1996,
            },
          ],
        }),
      },
    });

    const body = await bodyOf(
      await getData(await loadHandler(), `igdbId=${String(HADES_ID)}`),
    );

    expect(body.sources.hltb).toEqual({ status: 'none' });
  });

  /** The Hades page with another name in its JSON-LD (the first `"name"` is the game's). */
  function metacriticNamed(name: string, published = '2020-09-17'): SiteAnswer {
    const body = fixtureText('metacritic/hades.html')
      .replace('"name": "Hades"', `"name": ${JSON.stringify(name)}`)
      .replace(
        '"datePublished": "2020-09-17"',
        `"datePublished": "${published}"`,
      );
    return { status: 200, body, contentType: 'text/html' };
  }

  // H-01: Metacritic names a game with more than one page "Name (YYYY)".
  it('R37: página do Metacritic com o ano no nome ("Hades (2020)") é o mesmo jogo', async () => {
    routeIgdb();
    routeSites({
      ...HADES_SITES,
      metacritic: { hades: metacriticNamed('Hades (2020)') },
    });

    const body = await bodyOf(
      await getData(await loadHandler(), `igdbId=${String(HADES_ID)}`),
    );

    expect(body.sources.metacritic).toEqual({
      status: 'ok',
      data: { slug: 'hades', overall: 93, platforms: { pc: 93, switch: 92 } },
    });
  });

  it('R37: sem data de lançamento na página, vale o ano do nome ("Hades (2020)")', async () => {
    routeIgdb();
    routeSites({
      ...HADES_SITES,
      metacritic: { hades: metacriticNamed('Hades (2020)', '') },
    });

    const body = await bodyOf(
      await getData(await loadHandler(), `igdbId=${String(HADES_ID)}`),
    );

    expect(body.sources.metacritic).toMatchObject({
      status: 'ok',
      data: { slug: 'hades', overall: 93 },
    });
  });

  it('R37: página do Metacritic com o ano no nome a 2 ou mais de distância não é aceita', async () => {
    routeIgdb();
    routeSites({
      ...HADES_SITES,
      metacritic: { hades: metacriticNamed('Hades (1996)', '1996-05-01') },
    });

    const body = await bodyOf(
      await getData(await loadHandler(), `igdbId=${String(HADES_ID)}`),
    );

    expect(body.sources.metacritic).toEqual({ status: 'none' });
  });

  // H-02: Metacritic gives a second page with the same name the address
  // "<slug>-<year>"; Ocarina of Time on Switch 2 (IGDB 2026) lives there.
  const OCARINA = 'The Legend of Zelda: Ocarina of Time';
  const OCARINA_SLUG = 'the-legend-of-zelda-ocarina-of-time';

  /** IGDB knows a game named `OCARINA` released only in the given years. */
  function routeOcarina(years: readonly number[]): void {
    routeIgdb({ name: OCARINA });
    const [game] = gameHades;
    const releaseDates = years.map((year, index) => ({
      ...game?.release_dates[0],
      id: 100 + index,
      y: year,
      date: Date.UTC(year, 10, 5) / 1000,
    }));
    server.use(
      http.post(IGDB_URL, () =>
        HttpResponse.json([
          {
            ...game,
            name: OCARINA,
            first_release_date: releaseDates[0]?.date,
            release_dates: releaseDates,
          },
        ]),
      ),
    );
  }

  it('R37: com a página sem ano de 1998, vale a "<endereço>-2026" de um jogo de 2026', async () => {
    routeOcarina([2026]);
    const sites = routeSites({
      metacritic: {
        [OCARINA_SLUG]: metacriticNamed(`${OCARINA} (1998)`, '1998-11-23'),
        [`${OCARINA_SLUG}-2026`]: metacriticNamed(OCARINA, '2026-11-05'),
      },
    });

    const body = await bodyOf(
      await getData(await loadHandler(), `igdbId=${String(HADES_ID)}`),
    );

    expect(body.sources.metacritic).toEqual({
      status: 'ok',
      data: {
        slug: `${OCARINA_SLUG}-2026`,
        overall: 93,
        platforms: { pc: 93, switch: 92 },
      },
    });
    expect(sites.of('metacritic-search')).toEqual([]);
  });

  it('R37: a página sem ano continua valendo quando o ano dela é o do jogo', async () => {
    routeIgdb();
    routeSites({
      ...HADES_SITES,
      metacritic: {
        hades: metacriticNamed('Hades (2020)'),
        'hades-2018': metacriticNamed('Hades', '2019-01-10'),
      },
    });

    const body = await bodyOf(
      await getData(await loadHandler(), `igdbId=${String(HADES_ID)}`),
    );

    expect(body.sources.metacritic).toMatchObject({
      status: 'ok',
      data: { slug: 'hades' },
    });
  });

  it('R37: duas páginas com o mesmo nome e o mesmo ano empatam e nenhuma é ligada', async () => {
    routeOcarina([2026]);
    routeSites({
      metacritic: {
        [OCARINA_SLUG]: metacriticNamed(OCARINA, '2026-03-01'),
        [`${OCARINA_SLUG}-2026`]: metacriticNamed(OCARINA, '2026-11-05'),
      },
    });

    const body = await bodyOf(
      await getData(await loadHandler(), `igdbId=${String(HADES_ID)}`),
    );

    expect(body.sources.metacritic).toEqual({ status: 'none' });
  });

  it('R37: nenhuma página com o nome e um ano perto dá none', async () => {
    routeOcarina([2026]);
    routeSites({
      metacritic: {
        [OCARINA_SLUG]: metacriticNamed(`${OCARINA} (1998)`, '1998-11-23'),
      },
    });

    const body = await bodyOf(
      await getData(await loadHandler(), `igdbId=${String(HADES_ID)}`),
    );

    expect(body.sources.metacritic).toEqual({ status: 'none' });
  });

  it('S3: uma página fora do ar não derruba a fonte quando outra é a do jogo', async () => {
    routeOcarina([2026]);
    routeSites({
      metacritic: {
        [OCARINA_SLUG]: SERVER_ERROR,
        [`${OCARINA_SLUG}-2026`]: metacriticNamed(OCARINA, '2026-11-05'),
      },
    });

    const body = await bodyOf(
      await getData(await loadHandler(), `igdbId=${String(HADES_ID)}`),
    );

    expect(body.sources.metacritic).toMatchObject({
      status: 'ok',
      data: { slug: `${OCARINA_SLUG}-2026` },
    });
  });

  it('S3: sem página do jogo e com uma fora do ar, a fonte é failed/source-down', async () => {
    routeOcarina([2026]);
    routeSites({
      metacritic: {
        [OCARINA_SLUG]: metacriticNamed(`${OCARINA} (1998)`, '1998-11-23'),
        [`${OCARINA_SLUG}-2026`]: SERVER_ERROR,
      },
    });

    const body = await bodyOf(
      await getData(await loadHandler(), `igdbId=${String(HADES_ID)}`),
    );

    expect(body.sources.metacritic).toEqual({
      status: 'failed',
      reason: 'source-down',
    });
  });
});

const BAD_ANSWERS: readonly (readonly [string, SiteAnswer])[] = [
  ['página de desafio anti-robô', CHALLENGE],
  ['403', FORBIDDEN],
  ['500', SERVER_ERROR],
  ['resposta ilegível', UNREADABLE],
];

// covers API-SOURCE-02 (S2, S3, S5)
describe('GET /api/game-data: falhas e ausências', () => {
  it.each(BAD_ANSWERS)(
    'S3: HowLongToBeat com %s dá failed/source-down, e as outras fontes continuam ok',
    async (_label, bad) => {
      routeIgdb();
      routeSites({ ...HADES_SITES, hltbInit: bad });

      const response = await getData(
        await loadHandler(),
        `igdbId=${String(HADES_ID)}`,
      );

      expect(response.status).toBe(200);
      const body = await bodyOf(response);
      expect(body.sources.hltb).toEqual({
        status: 'failed',
        reason: 'source-down',
      });
      expect(body.sources.metacritic.status).toBe('ok');
      expect(body.sources.igdb.status).toBe('ok');
      expect(body.sources.igdb.data?.playtime).toMatchObject({ status: 'ok' });
      expect(warned()).toMatch(/howlongtobeat|hltb/);
    },
  );

  it.each(BAD_ANSWERS)(
    'S3: Metacritic com %s dá failed/source-down, e as outras fontes continuam ok',
    async (_label, bad) => {
      routeIgdb();
      routeSites({ ...HADES_SITES, metacritic: { hades: bad } });

      const response = await getData(
        await loadHandler(),
        `igdbId=${String(HADES_ID)}`,
      );

      expect(response.status).toBe(200);
      const body = await bodyOf(response);
      expect(body.sources.metacritic).toEqual({
        status: 'failed',
        reason: 'source-down',
      });
      expect(body.sources.hltb.status).toBe('ok');
      expect(body.sources.igdb.status).toBe('ok');
      expect(warned()).toContain('metacritic');
    },
  );

  it('S5: os dois sites sem responder em 10 s dão failed/source-down e a resposta sai com 200', async () => {
    routeIgdb();
    routeSites({
      hltbInit: 'hang',
      hltbPages: {},
      metacritic: { hades: 'hang' },
    });

    const response = await getData(
      await loadHandler(),
      `igdbId=${String(HADES_ID)}`,
    );

    expect(response.status).toBe(200);
    const body = await bodyOf(response);
    expect(body.sources.hltb).toEqual({
      status: 'failed',
      reason: 'source-down',
    });
    expect(body.sources.metacritic).toEqual({
      status: 'failed',
      reason: 'source-down',
    });
    expect(body.sources.igdb.status).toBe('ok');
  }, 30_000);

  it('S2: jogo sem página nos dois sites dá none nos dois, que não é falha', async () => {
    routeIgdb();
    routeSites({});

    const response = await getData(
      await loadHandler(),
      `igdbId=${String(HADES_ID)}`,
    );

    expect(response.status).toBe(200);
    const body = await bodyOf(response);
    expect(body.sources.metacritic).toEqual({ status: 'none' });
    expect(body.sources.hltb).toEqual({ status: 'none' });
  });

  it('S2: o HowLongToBeat só com um resultado do tipo "hack" dá none', async () => {
    routeIgdb();
    routeSites({
      metacritic: {},
      hltbSearch: jsonFixture('howlongtobeat/search-hack-only.json'),
    });

    const body = await bodyOf(
      await getData(await loadHandler(), `igdbId=${String(HADES_ID)}`),
    );

    expect(body.sources.hltb).toEqual({ status: 'none' });
  });

  it('S5: consulta de tempo do IGDB em erro: igdb continua ok, playtime é failed e os sites seguem ok', async () => {
    routeIgdb({ timeStatus: 500 });
    routeSites(HADES_SITES);

    const response = await getData(
      await loadHandler(),
      `igdbId=${String(HADES_ID)}`,
    );

    expect(response.status).toBe(200);
    const body = await bodyOf(response);
    expect(body.sources.igdb.status).toBe('ok');
    expect(body.sources.igdb.data?.playtime).toEqual({ status: 'failed' });
    expect(body.sources.metacritic.status).toBe('ok');
    expect(body.sources.hltb.status).toBe('ok');
    expect(warned()).toContain('igdb');
  });

  it('R36: tempo zero no IGDB vira nulo, não zero hora', async () => {
    routeIgdb();
    server.use(
      http.post(TIME_URL, () =>
        HttpResponse.json([
          { id: 1, game_id: HADES_ID, hastily: 0, normally: 110520, count: 3 },
        ]),
      ),
    );
    routeSites(HADES_SITES);

    const body = await bodyOf(
      await getData(await loadHandler(), `igdbId=${String(HADES_ID)}`),
    );

    expect(body.sources.igdb.data?.playtime).toEqual({
      status: 'ok',
      main: null,
      mainExtra: HOURS_MAIN_EXTRA,
    });
  });

  it('R36: jogo sem registro de tempo no IGDB é ok sem números', async () => {
    routeIgdb();
    server.use(http.post(TIME_URL, () => HttpResponse.json([])));
    routeSites(HADES_SITES);

    const body = await bodyOf(
      await getData(await loadHandler(), `igdbId=${String(HADES_ID)}`),
    );

    expect(body.sources.igdb.data?.playtime).toEqual({
      status: 'ok',
      main: null,
      mainExtra: null,
    });
  });
});

// covers API-SOURCE-04 (S4, R37)
describe('GET /api/game-data: identificação guardada', () => {
  it('R37: abre direto as duas páginas, sem busca por título, mesmo com outro nome no IGDB', async () => {
    routeIgdb({ name: 'Nome Totalmente Diferente' });
    const sites = routeSites(HADES_SITES);

    const response = await getData(
      await loadHandler(),
      `igdbId=${String(HADES_ID)}&metacritic=hades&hltb=62941`,
    );

    const body = await bodyOf(response);
    expect(body.sources.metacritic).toMatchObject({
      status: 'ok',
      data: { slug: 'hades', overall: 93 },
    });
    expect(body.sources.hltb).toEqual({
      status: 'ok',
      data: { id: 62941, main: 23.6, mainExtra: 48.7 },
    });
    expect(sites.of('search')).toEqual([]);
    expect(sites.of('init')).toEqual([]);
    expect(sites.paths().toSorted()).toEqual(['/game/62941', '/game/hades/']);
  });

  it('S4: página guardada que deu 404 e candidato aceito pelo nome: ok com a identificação nova', async () => {
    routeIgdb();
    const sites = routeSites(HADES_SITES);

    const response = await getData(
      await loadHandler(),
      `igdbId=${String(HADES_ID)}&metacritic=hades-antigo&hltb=99999999`,
    );

    const body = await bodyOf(response);
    expect(body.sources.metacritic).toMatchObject({
      status: 'ok',
      data: { slug: 'hades' },
    });
    expect(body.sources.hltb).toMatchObject({
      status: 'ok',
      data: { id: 62941 },
    });
    expect(sites.paths()).toContain('/game/hades-antigo/');
    expect(sites.paths()).toContain('/game/99999999');
    expect(sites.of('metacritic-search')).toEqual([]);
  });

  it('S4: página guardada que deu 404 e nenhum candidato: failed/not-found', async () => {
    routeIgdb();
    routeSites({ hltbSearch: jsonFixture('howlongtobeat/search-empty.json') });

    const response = await getData(
      await loadHandler(),
      `igdbId=${String(HADES_ID)}&metacritic=hades-antigo&hltb=99999999`,
    );

    expect(response.status).toBe(200);
    const body = await bodyOf(response);
    expect(body.sources.metacritic).toEqual({
      status: 'failed',
      reason: 'not-found',
    });
    expect(body.sources.hltb).toEqual({
      status: 'failed',
      reason: 'not-found',
    });
  });

  it('S3: página guardada com 500 é source-down, sem procurar de novo', async () => {
    routeIgdb();
    const sites = routeSites({
      ...HADES_SITES,
      hltbPages: { 62941: SERVER_ERROR },
    });

    const body = await bodyOf(
      await getData(
        await loadHandler(),
        `igdbId=${String(HADES_ID)}&hltb=62941&skip=metacritic`,
      ),
    );

    expect(body.sources.hltb).toEqual({
      status: 'failed',
      reason: 'source-down',
    });
    expect(sites.of('search')).toEqual([]);
  });
});

// covers API-SOURCE-05 (S1, S2, 4.3)
describe('GET /api/game-data: fontes não consultadas', () => {
  it('S2: skip=hltb dá hltb skipped, sem nenhuma requisição ao site, e o Metacritic é consultado', async () => {
    routeIgdb();
    const sites = routeSites(HADES_SITES);

    const body = await bodyOf(
      await getData(
        await loadHandler(),
        `igdbId=${String(HADES_ID)}&skip=hltb`,
      ),
    );

    expect(body.sources.hltb).toEqual({ status: 'skipped' });
    expect(body.sources.metacritic.status).toBe('ok');
    expect(sites.requests.filter((item) => item.site === 'hltb')).toEqual([]);
  });

  it('S2: skip=metacritic dá metacritic skipped, sem requisição ao site', async () => {
    routeIgdb();
    const sites = routeSites(HADES_SITES);

    const body = await bodyOf(
      await getData(
        await loadHandler(),
        `igdbId=${String(HADES_ID)}&skip=metacritic`,
      ),
    );

    expect(body.sources.metacritic).toEqual({ status: 'skipped' });
    expect(body.sources.hltb.status).toBe('ok');
    expect(sites.requests.filter((item) => item.site === 'metacritic')).toEqual(
      [],
    );
  });

  it('S2: IGDB em falha e sem identificação: os dois sites são skipped e nenhum é chamado', async () => {
    routeIgdb({ gamesStatus: 500 });
    const sites = routeSites(HADES_SITES);

    const response = await getData(
      await loadHandler(),
      `igdbId=${String(HADES_ID)}`,
    );

    expect(response.status).toBe(200);
    const body = await bodyOf(response);
    expect(body.sources.igdb).toEqual({
      status: 'failed',
      reason: 'source-down',
    });
    expect(body.sources.metacritic).toEqual({ status: 'skipped' });
    expect(body.sources.hltb).toEqual({ status: 'skipped' });
    expect(sites.requests).toEqual([]);
  });

  it('S2: IGDB em falha com identificação guardada: os dois sites são consultados', async () => {
    routeIgdb({ gamesStatus: 500 });
    const sites = routeSites(HADES_SITES);

    const body = await bodyOf(
      await getData(
        await loadHandler(),
        `igdbId=${String(HADES_ID)}&metacritic=hades&hltb=62941`,
      ),
    );

    expect(body.sources.igdb.status).toBe('failed');
    expect(body.sources.metacritic.status).toBe('ok');
    expect(body.sources.hltb.status).toBe('ok');
    expect(sites.requests.length).toBeGreaterThanOrEqual(2);
  });

  it('IGDB só com o id guardado de um dos dois: o outro, sem identificação, é skipped', async () => {
    routeIgdb({ gamesStatus: 500 });
    const sites = routeSites(HADES_SITES);

    const body = await bodyOf(
      await getData(
        await loadHandler(),
        `igdbId=${String(HADES_ID)}&hltb=62941`,
      ),
    );

    expect(body.sources.hltb.status).toBe('ok');
    expect(body.sources.metacritic).toEqual({ status: 'skipped' });
    expect(sites.requests.filter((item) => item.site === 'metacritic')).toEqual(
      [],
    );
  });

  it('uma resposta só com igdb é lida pelo app com as outras fontes skipped e o tempo ok sem números', () => {
    const parsed = gameDataResponseSchema.parse({
      sources: {
        igdb: {
          status: 'ok',
          data: { coverUrl: null, genres: [], releases: {} },
        },
      },
    });

    expect(parsed.sources.metacritic).toEqual({ status: 'skipped' });
    expect(parsed.sources.hltb).toEqual({ status: 'skipped' });
    expect(parsed.sources.igdb).toMatchObject({
      status: 'ok',
      data: { playtime: { status: 'ok', main: null, mainExtra: null } },
    });
  });
});
