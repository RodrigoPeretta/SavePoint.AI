import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { appEnv } from './env';

/**
 * localStorage key of the stored session. Fixed (instead of derived from the
 * Supabase host) so `src/data/auth.ts` can tell, before the client restores it,
 * whether a session was stored (expired session, F01 S13).
 */
export const SESSION_STORAGE_KEY = 'sb-savepoint-auth-token';

let client: SupabaseClient<Database> | undefined;

/**
 * The app's single Supabase client, with the public (anon) key only
 * (architecture/TD-13). Pages never call it: queries, mutations and the session
 * live in hooks of `src/data`. OAuth uses the PKCE flow (F01 S8); the session is
 * persisted in the browser storage and renewed automatically (architecture/TD-10).
 */
export function supabase(): SupabaseClient<Database> {
  if (client === undefined) {
    const env = appEnv();
    client = createClient<Database>(
      env.VITE_SUPABASE_URL,
      env.VITE_SUPABASE_ANON_KEY,
      {
        auth: {
          flowType: 'pkce',
          storageKey: SESSION_STORAGE_KEY,
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      },
    );
  }
  return client;
}
