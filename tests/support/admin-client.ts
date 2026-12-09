import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { requireLocalEnv } from './local-env';

/**
 * Admin client of the LOCAL stack. The admin key only exists in tests/support/
 * (S20); it comes from LOCAL_ADMIN_KEY in .env.local, written by `env:start`.
 */
export function createAdminClient(): SupabaseClient {
  return createClient(
    requireLocalEnv('SUPABASE_URL'),
    requireLocalEnv('LOCAL_ADMIN_KEY'),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}

/** Client with the public (anon) key, as the app and the api use. */
export function createPublicClient(): SupabaseClient {
  return createClient(
    requireLocalEnv('SUPABASE_URL'),
    requireLocalEnv('SUPABASE_ANON_KEY'),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
