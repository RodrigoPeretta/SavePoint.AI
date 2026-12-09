import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../tests/support/msw-server';

const SUPABASE_URL = 'http://supabase.test';

async function loadHandler(): Promise<{
  GET: (request: Request) => Promise<Response>;
}> {
  vi.resetModules();
  return import('./health');
}

function call(
  handler: Awaited<ReturnType<typeof loadHandler>>,
): Promise<Response> {
  return handler.GET(new Request('http://localhost/api/health'));
}

beforeEach(() => {
  vi.stubEnv('SUPABASE_URL', SUPABASE_URL);
  vi.stubEnv('SUPABASE_ANON_KEY', 'anon-key-for-tests');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

// covers API-HEALTH-01, API-HEALTH-02 (S22), CLI-TEST-01
describe('GET /api/health', () => {
  it('responde 200 com app e db ok quando public.health() responde', async () => {
    server.use(
      http.post(`${SUPABASE_URL}/rest/v1/rpc/health`, () =>
        HttpResponse.json('ok'),
      ),
    );

    const response = await call(await loadHandler());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ app: 'ok', db: 'ok' });
  });

  it('chama public.health() só com a chave pública, sem token do usuário', async () => {
    let apikey: string | null = null;
    let authorization: string | null = null;
    server.use(
      http.post(`${SUPABASE_URL}/rest/v1/rpc/health`, ({ request }) => {
        apikey = request.headers.get('apikey');
        authorization = request.headers.get('authorization');
        return HttpResponse.json('ok');
      }),
    );

    await call(await loadHandler());

    expect(apikey).toBe('anon-key-for-tests');
    expect(authorization).toBe('Bearer anon-key-for-tests');
  });

  it('responde 503 com db down quando o Supabase devolve erro', async () => {
    server.use(
      http.post(`${SUPABASE_URL}/rest/v1/rpc/health`, () =>
        HttpResponse.json({ message: 'boom' }, { status: 500 }),
      ),
    );

    const response = await call(await loadHandler());

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ app: 'ok', db: 'down' });
  });

  it('responde 503 com db down quando o Supabase está inalcançável', async () => {
    server.use(
      http.post(`${SUPABASE_URL}/rest/v1/rpc/health`, () =>
        HttpResponse.error(),
      ),
    );

    const response = await call(await loadHandler());

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ app: 'ok', db: 'down' });
  });
});
