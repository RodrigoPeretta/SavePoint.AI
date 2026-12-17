import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { HttpResponse, delay, http, type HttpHandler } from 'msw';
import { server } from './msw-server';

/**
 * MSW handlers for the two sites F06 reads (G10): Metacritic and
 * HowLongToBeat. Every request is recorded with its user agent, so a test can
 * prove who the function says it is (nota-tempo/TD-02) and which pages it
 * opened. A request nobody mocked fails (`onUnhandledFrame: 'error'`).
 */

const HLTB = 'https://howlongtobeat.com';
const METACRITIC = 'https://www.metacritic.com';

/** What a site answers. `hang` never answers (the 10 s deadline of spec 4.4). */
export type SiteAnswer =
  'hang' | { status: number; body: string; contentType: string };

export function fixtureText(path: string): string {
  return readFileSync(resolve(process.cwd(), 'tests/fixtures', path), 'utf8');
}

export function htmlFixture(path: string): SiteAnswer {
  return { status: 200, body: fixtureText(path), contentType: 'text/html' };
}

export function jsonFixture(path: string): SiteAnswer {
  return {
    status: 200,
    body: fixtureText(path),
    contentType: 'application/json',
  };
}

export const FORBIDDEN: SiteAnswer = {
  status: 403,
  body: 'Forbidden',
  contentType: 'text/plain',
};
export const SERVER_ERROR: SiteAnswer = {
  status: 500,
  body: 'Internal Server Error',
  contentType: 'text/plain',
};
export const NOT_FOUND: SiteAnswer = {
  status: 404,
  body: '<!DOCTYPE html><html><head><title>Page Not Found</title></head><body>404</body></html>',
  contentType: 'text/html',
};
/** The anti-bot page: an HTML 200 with the "Client Challenge" title. */
export const CHALLENGE: SiteAnswer = htmlFixture(
  'howlongtobeat/challenge.html',
);
/** A 200 that is not what the adapter reads. */
export const UNREADABLE: SiteAnswer = {
  status: 200,
  body: '<!DOCTYPE html><html><head><title>Outra coisa</title></head><body>nada aqui</body></html>',
  contentType: 'text/html',
};

export interface SiteRequest {
  site: 'hltb' | 'metacritic';
  kind: 'init' | 'search' | 'page' | 'metacritic-search';
  method: string;
  url: string;
  userAgent: string | null;
  body: string;
}

export interface SiteMocks {
  requests: SiteRequest[];
  /** The requests of one kind. */
  of: (kind: SiteRequest['kind']) => SiteRequest[];
  /** The path of every request to a site, in order. */
  paths: () => string[];
}

export interface SiteOptions {
  /** `GET /api/search/site/init`; the default is the real shape (a token). */
  hltbInit?: SiteAnswer;
  /** `POST /api/search/site`; the default finds nothing. */
  hltbSearch?: SiteAnswer;
  /** `GET /game/<id>` by id; an id left out answers 404. */
  hltbPages?: Record<number, SiteAnswer>;
  /** `GET /game/<slug>/` by slug; a slug left out answers 404. */
  metacritic?: Record<string, SiteAnswer>;
}

async function answer(given: SiteAnswer): Promise<Response> {
  if (given === 'hang') {
    await delay('infinite');
    return new HttpResponse(null, { status: 504 });
  }
  return new HttpResponse(given.body, {
    status: given.status,
    headers: { 'content-type': given.contentType },
  });
}

/** Registers the handlers of both sites on the shared MSW server. */
export function routeSites(options: SiteOptions = {}): SiteMocks {
  const requests: SiteRequest[] = [];
  const record = async (
    request: Request,
    site: SiteRequest['site'],
    kind: SiteRequest['kind'],
  ): Promise<void> => {
    requests.push({
      site,
      kind,
      method: request.method,
      url: request.url,
      userAgent: request.headers.get('user-agent'),
      body: request.method === 'POST' ? await request.text() : '',
    });
  };
  const handlers: HttpHandler[] = [
    http.get(`${HLTB}/api/search/site/init`, async ({ request }) => {
      await record(request, 'hltb', 'init');
      return answer(options.hltbInit ?? jsonFixture('howlongtobeat/init.json'));
    }),
    http.post(`${HLTB}/api/search/site`, async ({ request }) => {
      await record(request, 'hltb', 'search');
      return answer(
        options.hltbSearch ?? jsonFixture('howlongtobeat/search-empty.json'),
      );
    }),
    http.get(`${HLTB}/game/:id`, async ({ request, params }) => {
      await record(request, 'hltb', 'page');
      const given = options.hltbPages?.[Number(params.id)];
      return answer(given ?? NOT_FOUND);
    }),
    http.get(`${METACRITIC}/game/:slug/`, async ({ request, params }) => {
      await record(request, 'metacritic', 'page');
      const slug = String(params.slug);
      return answer(options.metacritic?.[slug] ?? NOT_FOUND);
    }),
    http.get(`${METACRITIC}/search/*`, async ({ request }) => {
      await record(request, 'metacritic', 'metacritic-search');
      return answer(NOT_FOUND);
    }),
  ];
  server.use(...handlers);
  return {
    requests,
    of: (kind) => requests.filter((item) => item.kind === kind),
    paths: () => requests.map((item) => new URL(item.url).pathname),
  };
}
