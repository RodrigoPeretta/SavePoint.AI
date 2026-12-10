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
    // Date too: supabase-js keeps a failed renewal in a cooldown measured
    // with Date.now(), and the test has to get past it.
    toFake: ['setTimeout', 'setInterval', 'Date'],
    shouldAdvanceTime: true,
  });
});

afterEach(() => {
  vi.useRealTimers();
});

// Regression for review finding R-CODE-02 (F01 S13 + F02 S17): a session kept
// offline whose renewal the server refuses once the connection is back must end
// in "expired" (message "Sua sessão expirou"), not in "signed-out".
describe('sessão mantida offline e recusada ao reconectar', () => {
  it('S17/S13: recusa do servidor após voltar a conexão vira "expired"', async () => {
    storeExpiredSession();
    let refused = false;
    server.use(
      http.post('*/auth/v1/token', () => {
        return refused
          ? HttpResponse.json(
              {
                code: 'refresh_token_not_found',
                error_code: 'refresh_token_not_found',
                msg: 'Invalid Refresh Token: Refresh Token Not Found',
              },
              { status: 400 },
            )
          : HttpResponse.error();
      }),
    );

    render(<Probe />);
    // supabase-js retries the renewal with backoff before giving up offline
    await vi.advanceTimersByTimeAsync(60_000);
    await waitFor(() => {
      expect(screen.getByTestId('status').textContent).toBe('signed-in');
    });

    // The connection comes back and the server refuses the refresh token; the
    // renewal runs on "online" or on the next auto refresh tick once the
    // cooldown of the last network failure is over.
    refused = true;
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(120_000);

    await waitFor(() => {
      expect(screen.getByTestId('status').textContent).toBe('expired');
    });
  });
});
