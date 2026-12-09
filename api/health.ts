import { createClient } from '@supabase/supabase-js';
import { env } from './_lib/env';
import { json } from './_lib/http';

// One client per function instance, public key only, no session (N7, architecture/TD-13).
const client = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DB_TIMEOUT_MS = 5_000;

/** True when `public.health()` answers 'ok'; any error or timeout means the database is down. */
export async function databaseIsUp(): Promise<boolean> {
  try {
    const response = await client
      .rpc('health')
      .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
    if (response.error !== null) {
      console.warn('health: public.health() failed', response.error.message);
      return false;
    }
    return response.data === 'ok';
  } catch (error) {
    console.warn('health: database unreachable', error);
    return false;
  }
}

/** GET /api/health (public, no token): 200 `{ app, db: 'ok' }` or 503 `{ app, db: 'down' }`. */
export async function GET(_request: Request): Promise<Response> {
  return (await databaseIsUp())
    ? json({ app: 'ok', db: 'ok' })
    : json({ app: 'ok', db: 'down' }, 503);
}
