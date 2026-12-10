import { HttpResponse, http, type RequestHandler } from 'msw';

/** Row of `account_preferences` as PostgREST returns it. */
export interface PreferencesRow {
  user_id: string;
  my_platforms: string[] | null;
  sound_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export const TEST_USER_ID = '11111111-1111-4111-8111-111111111111';

const SESSION_KEY = 'sb-savepoint-auth-token';
const OBJECT_ACCEPT = 'application/vnd.pgrst.object+json';

function base64url(value: unknown): string {
  return btoa(JSON.stringify(value))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

const USER = {
  id: TEST_USER_ID,
  aud: 'authenticated',
  role: 'authenticated',
  email: 'conta@savepoint.test',
  app_metadata: {},
  user_metadata: {},
  created_at: '2026-01-01T00:00:00Z',
};

/** Puts a valid (not expired) fake session in localStorage, so the app is signed in. */
export function seedSignedInSession(): void {
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;
  const accessToken = [
    base64url({ alg: 'HS256', typ: 'JWT' }),
    base64url({
      sub: TEST_USER_ID,
      role: 'authenticated',
      aud: 'authenticated',
      exp: expiresAt,
    }),
    'signature',
  ].join('.');
  window.localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      access_token: accessToken,
      refresh_token: 'refresh-token',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: expiresAt,
      user: USER,
    }),
  );
}

export interface PreferencesBackend {
  /** MSW handlers: pass to `server.use(...backend.handlers)`. */
  handlers: RequestHandler[];
  /** Current stored row (`null` when the account never saved anything). */
  row: () => PreferencesRow | null;
  /** Bodies of the write requests received, in order. */
  writes: () => Record<string, unknown>[];
  /** From now on every write fails with 500. */
  failWrites: () => void;
}

function rowFrom(
  existing: PreferencesRow | null,
  patch: Record<string, unknown>,
): PreferencesRow {
  const now = new Date().toISOString();
  return {
    user_id: TEST_USER_ID,
    my_platforms: null,
    sound_enabled: false,
    created_at: now,
    updated_at: now,
    ...existing,
    ...patch,
  };
}

/**
 * In-memory stand-in for the `account_preferences` table of the signed-in
 * account (read, upsert and update through PostgREST), plus the Auth user
 * endpoint. Only the network is simulated: the app code under test is real.
 */
export function createPreferencesBackend(
  initial: PreferencesRow | null = null,
): PreferencesBackend {
  let stored = initial;
  let failing = false;
  const writes: Record<string, unknown>[] = [];

  const respond = (
    request: Request,
    status: number,
  ): ReturnType<typeof HttpResponse.json> | Response => {
    const prefer = request.headers.get('prefer') ?? '';
    if (!prefer.includes('return=representation') || stored === null) {
      return new HttpResponse(null, { status: status === 201 ? 201 : 204 });
    }
    const wantsObject = (request.headers.get('accept') ?? '').includes(
      OBJECT_ACCEPT,
    );
    return HttpResponse.json(wantsObject ? stored : [stored], { status });
  };

  const write = async (request: Request, status: number): Promise<Response> => {
    if (failing) {
      return HttpResponse.json(
        { code: 'XX000', message: 'falha simulada' },
        { status: 500 },
      );
    }
    const raw: unknown = await request.json();
    const body = (Array.isArray(raw) ? raw[0] : raw) as Record<string, unknown>;
    writes.push(body);
    stored = rowFrom(stored, body);
    return respond(request, status);
  };

  const handlers: RequestHandler[] = [
    http.get('*/rest/v1/account_preferences', ({ request }) => {
      const wantsObject = (request.headers.get('accept') ?? '').includes(
        OBJECT_ACCEPT,
      );
      if (wantsObject) {
        return stored === null
          ? HttpResponse.json(
              {
                code: 'PGRST116',
                details: 'The result contains 0 rows',
                hint: null,
                message:
                  'JSON object requested, multiple (or no) rows returned',
              },
              { status: 406 },
            )
          : HttpResponse.json(stored);
      }
      return HttpResponse.json(stored === null ? [] : [stored]);
    }),
    http.post('*/rest/v1/account_preferences', ({ request }) =>
      write(request, 201),
    ),
    http.patch('*/rest/v1/account_preferences', ({ request }) =>
      write(request, 200),
    ),
    http.get('*/auth/v1/user', () => HttpResponse.json(USER)),
  ];

  return {
    handlers,
    row: () => stored,
    writes: () => writes,
    failWrites: () => {
      failing = true;
    },
  };
}
