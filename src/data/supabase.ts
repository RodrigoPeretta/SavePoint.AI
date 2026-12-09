import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { appEnv } from './env';

let client: SupabaseClient<Database> | undefined;

/**
 * The app's single Supabase client, with the public (anon) key only
 * (architecture/TD-13). Pages never call it: queries and mutations live in
 * hooks of `src/data`. The first query on a table with an owner comes in F01.
 */
export function supabase(): SupabaseClient<Database> {
  if (client === undefined) {
    const env = appEnv();
    client = createClient<Database>(
      env.VITE_SUPABASE_URL,
      env.VITE_SUPABASE_ANON_KEY,
    );
  }
  return client;
}
