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

/** Updates a game with the account's own client (RLS applies). */
export async function updateGame(
  account: FreshAccount,
  id: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const client = await clientOf(account);
  const saved = await client.from('games').update(patch).eq('id', id);
  if (saved.error !== null) throw saved.error;
}

export interface CompletionRow {
  id: string;
  game_id: string;
  completed_month: string;
  rating: number | null;
  comment: string | null;
  created_at: string;
}

/** Marks a game as done through `complete_game` (R20); returns the completion id. */
export async function completeGame(
  account: FreshAccount,
  gameId: string,
  completion: {
    month: string;
    rating?: number | null;
    comment?: string | null;
  },
): Promise<string> {
  const client = await clientOf(account);
  const saved = await client.rpc('complete_game', {
    p_game_id: gameId,
    p_month: completion.month,
    p_rating: completion.rating ?? null,
    p_comment: completion.comment ?? null,
  });
  if (saved.error !== null) throw saved.error;
  return saved.data as string;
}

/** The completions of a game, oldest first. */
export async function readCompletions(
  account: FreshAccount,
  gameId: string,
): Promise<CompletionRow[]> {
  const client = await clientOf(account);
  const read = await client
    .from('game_completions')
    .select()
    .eq('game_id', gameId)
    .order('created_at', { ascending: true });
  if (read.error !== null) throw read.error;
  return read.data as CompletionRow[];
}

export interface ReleaseHistoryRow {
  release_precision: string;
  release_date: string | null;
  recorded_at: string;
}

/** The release history of a game, oldest first (R13). */
export async function readReleaseHistory(
  account: FreshAccount,
  gameId: string,
): Promise<ReleaseHistoryRow[]> {
  const client = await clientOf(account);
  const read = await client
    .from('release_history')
    .select('release_precision, release_date, recorded_at')
    .eq('game_id', gameId)
    .order('recorded_at', { ascending: true });
  if (read.error !== null) throw read.error;
  return read.data;
}

export interface HistoryMarkRow {
  release_date: string | null;
  counts_as_delay: boolean;
}

/** The release history of a game with the delay mark of each entry, oldest first (F05, R14, R28). */
export async function readHistoryMarks(
  account: FreshAccount,
  gameId: string,
): Promise<HistoryMarkRow[]> {
  const client = await clientOf(account);
  const read = await client
    .from('release_history')
    .select('release_date, counts_as_delay')
    .eq('game_id', gameId)
    .order('recorded_at', { ascending: true });
  if (read.error !== null) throw read.error;
  return read.data;
}

/** Local date `days` after (or before, when negative) the runner's today, as `YYYY-MM-DD`. */
export function runnerDayOffset(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${String(date.getFullYear())}-${month}-${day}`;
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
