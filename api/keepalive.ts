import { json } from './_lib/http';
import { databaseIsUp } from './health';

/**
 * GET /api/keepalive (public, no token): called daily by the Vercel cron
 * (vercel.json, architecture/TD-17) so the free Supabase project is not paused.
 */
export async function GET(_request: Request): Promise<Response> {
  return (await databaseIsUp())
    ? json({ db: 'ok' })
    : json({ db: 'down' }, 503);
}
