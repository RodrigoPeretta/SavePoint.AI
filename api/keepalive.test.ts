import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../tests/support/msw-server';

const SUPABASE_URL = 'http://supabase.test';

async function call(): Promise<Response> {
  vi.resetModules();
  const handler = await import('./keepalive');
  return handler.GET(new Request('http://localhost/api/keepalive'));
}

beforeEach(() => {
  vi.stubEnv('SUPABASE_URL', SUPABASE_URL);
  vi.stubEnv('SUPABASE_ANON_KEY', 'anon-key-for-tests');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

// covers API-KEEPALIVE-01, API-KEEPALIVE-02 (S23)
describe('GET /api/keepalive', () => {
  it('responde 200 com db ok quando public.health() responde', async () => {
    server.use(
      http.post(`${SUPABASE_URL}/rest/v1/rpc/health`, () =>
        HttpResponse.json('ok'),
      ),
    );

    const response = await call();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ db: 'ok' });
  });

  it('responde 503 com db down quando o Supabase devolve erro', async () => {
    server.use(
      http.post(`${SUPABASE_URL}/rest/v1/rpc/health`, () =>
        HttpResponse.json({ message: 'boom' }, { status: 500 }),
      ),
    );

    const response = await call();

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ db: 'down' });
  });

  it('responde 503 com db down quando o Supabase está inalcançável', async () => {
    server.use(
      http.post(`${SUPABASE_URL}/rest/v1/rpc/health`, () =>
        HttpResponse.error(),
      ),
    );

    const response = await call();

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ db: 'down' });
  });
});
