import { render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../tests/support/msw-server';
import { useSessionState } from './auth';

vi.hoisted(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-anon-key');
});

const SESSION_KEY = 'sb-savepoint-auth-token';

function base64url(value: unknown): string {
  return btoa(JSON.stringify(value))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

/** A stored session whose access token already expired (needs a refresh to be used). */
function storeExpiredSession(): void {
  const token = [
    base64url({ alg: 'HS256', typ: 'JWT' }),
    base64url({ sub: 'u1', role: 'authenticated', exp: 1 }),
    'signature',
  ].join('.');
  window.localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      access_token: token,
      refresh_token: 'refresh-token',
      token_type: 'bearer',
      expires_in: 0,
      expires_at: 1,
      user: { id: 'u1', aud: 'authenticated', email: 'a@b.c' },
    }),
  );
}

function Probe(): React.JSX.Element {
  const state = useSessionState();
  return <p data-testid="status">{state.status}</p>;
}

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers({
    toFake: ['setTimeout', 'setInterval'],
    shouldAdvanceTime: true,
  });
});

afterEach(() => {
  vi.useRealTimers();
});

// covers E2E-OFFLINE-01 (S17, unit part): a network failure on renewal is not an expired session
describe('sessão guardada vencida sem conexão', () => {
  it('S17: falha de rede ao renovar não vira "expired" nem "signed-out"', async () => {
    storeExpiredSession();
    let refreshCalls = 0;
    server.use(
      http.post('*/auth/v1/token', () => {
        refreshCalls += 1;
        return HttpResponse.error();
      }),
    );

    render(<Probe />);

    await waitFor(() => {
      expect(refreshCalls).toBeGreaterThan(0);
    });
    // supabase-js retries the renewal with backoff (about 25 s) before giving up
    await vi.advanceTimersByTimeAsync(60_000);
    const status = screen.getByTestId('status').textContent;
    expect(status).not.toBe('expired');
    expect(status).not.toBe('signed-out');
  });
});
