import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { createAdminClient, createPublicClient } from './admin-client';
import { databaseUrl } from './local-env';

export interface FreshAccount {
  id: string;
  email: string;
  password: string;
}

export interface StoredPreferences {
  my_platforms: string[] | null;
  sound_enabled: boolean;
}

async function withDb(fn: (client: pg.Client) => Promise<void>): Promise<void> {
  const client = new pg.Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    await fn(client);
  } finally {
    await client.end();
  }
}

/**
 * Creates a new authorized account of the LOCAL stack, without any row in
 * `account_preferences` (FRESH_ACCOUNT of the F02 contract). For Playwright
 * tests, which cannot use the vitest-based `createTestUser`. Pair it with
 * `deleteFreshAccount`.
 */
export async function createFreshAccount(
  options: { userMetadata?: Record<string, unknown> } = {},
): Promise<FreshAccount> {
  const email = `fresh-${randomUUID()}@savepoint.test`;
  const password = `pw-${randomUUID()}`;
  await withDb(async (db) => {
    await db.query(
      'insert into private.authorized_emails (email) values (lower($1)) on conflict do nothing',
      [email],
    );
  });
  const created = await createAdminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    ...(options.userMetadata === undefined
      ? {}
      : { user_metadata: options.userMetadata }),
  });
  if (created.error !== null) throw created.error;
  return { id: created.data.user.id, email, password };
}

/** Deletes the account (and its rows, by cascade) and takes it out of the list. */
export async function deleteFreshAccount(account: FreshAccount): Promise<void> {
  await createAdminClient().auth.admin.deleteUser(account.id);
  await withDb(async (db) => {
    await db.query(
      'delete from private.authorized_emails where email = lower($1)',
      [account.email],
    );
  });
}

/** The account's own `account_preferences` row, read by the account (RLS), or null. */
export async function readPreferences(
  account: FreshAccount,
): Promise<StoredPreferences | null> {
  const client = createPublicClient();
  const signedIn = await client.auth.signInWithPassword({
    email: account.email,
    password: account.password,
  });
  if (signedIn.error !== null) throw signedIn.error;
  const read = await client
    .from('account_preferences')
    .select('my_platforms, sound_enabled')
    .maybeSingle();
  if (read.error !== null) throw read.error;
  const data: StoredPreferences | null = read.data;
  return data;
}
