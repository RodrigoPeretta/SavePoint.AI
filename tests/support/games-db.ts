import type { SupabaseClient } from '@supabase/supabase-js';
import { createPublicClient } from './admin-client';
import type { FreshAccount } from './fresh-account';

/** A row of `games` as the account reads it (columns of spec 4.2). */
export type GameRow = Record<string, unknown> & {
  id: string;
  title: string;
  platform: string;
};

/** Client signed in as the account, with the public key (RLS applies). */
export async function clientOf(account: FreshAccount): Promise<SupabaseClient> {
  const client = createPublicClient();
  const signedIn = await client.auth.signInWithPassword({
    email: account.email,
    password: account.password,
  });
  if (signedIn.error !== null) throw signedIn.error;
  return client;
}

/** Every game of the account, oldest first. */
export async function readGames(account: FreshAccount): Promise<GameRow[]> {
  const client = await clientOf(account);
  const read = await client
    .from('games')
    .select()
    .order('created_at', { ascending: true });
  if (read.error !== null) throw read.error;
  return read.data as GameRow[];
}

/** Every category the account created. */
export async function readCategories(
  account: FreshAccount,
): Promise<{ id: string; name: string }[]> {
  const client = await clientOf(account);
  const read = await client.from('account_categories').select();
  if (read.error !== null) throw read.error;
  return read.data as { id: string; name: string }[];
}

/** Writes a game with the account's own client; returns its id. */
export async function insertGame(
  account: FreshAccount,
  row: Record<string, unknown>,
): Promise<string> {
  const client = await clientOf(account);
  const saved = await client
    .from('games')
    .insert({
      title: 'Jogo de Teste',
      platform: 'switch',
      release_precision: 'tbd',
      release_date: null,
      ownership: 'NAO_TENHO',
      ...row,
    })
    .select('id')
    .single();
  if (saved.error !== null) throw saved.error;
  const inserted: { id: string } = saved.data;
  return inserted.id;
}

/** Creates a category of the account; returns its id. */
export async function insertCategory(
  account: FreshAccount,
  name: string,
): Promise<string> {
  const client = await clientOf(account);
  const saved = await client
    .from('account_categories')
    .insert({ name, name_key: name.toLowerCase() })
    .select('id')
    .single();
  if (saved.error !== null) throw saved.error;
  const inserted: { id: string } = saved.data;
  return inserted.id;
}

/** Sets Minhas plataformas of the account. */
export async function setMyPlatforms(
  account: FreshAccount,
  platforms: string[],
): Promise<void> {
  const client = await clientOf(account);
  const saved = await client
    .from('account_preferences')
    .upsert({ my_platforms: platforms }, { onConflict: 'user_id' });
  if (saved.error !== null) throw saved.error;
}

/** Local date 'YYYY-MM-DD' by the runner's clock (never the page's, F02 gotcha). */
export function runnerToday(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${String(now.getFullYear())}-${month}-${day}`;
}

/** Current year by the runner's clock. */
export function runnerYear(): number {
  return new Date().getFullYear();
}
