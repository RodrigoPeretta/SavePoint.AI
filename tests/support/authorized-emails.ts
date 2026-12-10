import pg from 'pg';
import { onTestFinished } from 'vitest';
import { databaseUrl } from './local-env';

/**
 * Runs `fn` with a short-lived connection to the LOCAL database as the owner
 * role (F01: the list of authorized accounts is unreachable by the public API).
 */
export async function withDb<T>(
  fn: (client: pg.Client) => Promise<T>,
): Promise<T> {
  const client = new pg.Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

/** Puts `email` (lower-cased) in `private.authorized_emails`. */
export async function authorizeEmail(email: string): Promise<void> {
  await withDb((client) =>
    client.query(
      'insert into private.authorized_emails (email) values (lower($1)) on conflict do nothing',
      [email],
    ),
  );
}

/** Takes `email` (any case) out of the list. */
export async function unauthorizeEmail(email: string): Promise<void> {
  await withDb((client) =>
    client.query(
      'delete from private.authorized_emails where email = lower($1)',
      [email],
    ),
  );
}

/**
 * Authorizes `email` for the current test and removes it from the list when the
 * test ends. Must be called inside a test or a hook.
 */
export async function authorizeEmailForTest(email: string): Promise<void> {
  await authorizeEmail(email);
  onTestFinished(async () => {
    await unauthorizeEmail(email);
  });
}

/** Deletes any account with `email` (owner SQL), for cleanup after sign-up tests. */
export async function deleteAccountByEmail(email: string): Promise<void> {
  await withDb((client) =>
    client.query('delete from auth.users where lower(email) = lower($1)', [
      email,
    ]),
  );
}
