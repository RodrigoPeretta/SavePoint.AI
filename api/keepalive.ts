import { createClient } from '@supabase/supabase-js';
import { databaseIsUp } from './_lib/database.js';
import { env } from './_lib/env.js';
import { json } from './_lib/http.js';

// One client per function instance, public key only, no session (N7, architecture/TD-13).
const client = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

/**
 * GET /api/keepalive (public, no token): called daily by the Vercel cron
 * (vercel.json, architecture/TD-17) so the free Supabase project is not paused.
 */
export async function GET(_request: Request): Promise<Response> {
  const up = await databaseIsUp((signal) =>
    client.rpc('health').abortSignal(signal),
  );
  return up ? json({ db: 'ok' }) : json({ db: 'down' }, 503);
}
