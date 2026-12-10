import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { onTestFinished } from 'vitest';
import { createAdminClient, createPublicClient } from '../support/admin-client';
import { authorizeEmailForTest } from '../support/authorized-emails';
import { requireLocalEnv } from '../support/local-env';

export interface TestUser {
  id: string;
  email: string;
  password: string;
  /** Client already signed in as this user, using the public key. */
  client: SupabaseClient;
}

const AUTH_READY_TIMEOUT_MS = 20_000;

/** Waits until the local Auth answers its health endpoint (S16, TD-F00-01). */
async function waitForAuth(): Promise<void> {
  const url = `${requireLocalEnv('SUPABASE_URL')}/auth/v1/health`;
  const apiKey = requireLocalEnv('SUPABASE_ANON_KEY');
  const deadline = Date.now() + AUTH_READY_TIMEOUT_MS;
  for (;;) {
    try {
      const response = await fetch(url, { headers: { apikey: apiKey } });
      if (response.ok) return;
    } catch {
      // the stack is still starting: try again until the deadline
    }
    if (Date.now() > deadline) {
      throw new Error(
        `Auth did not answer ${url} in ${AUTH_READY_TIMEOUT_MS} ms`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

/**
 * Creates an account in the local stack and deletes it when the test ends (S20).
 * The e-mail is registered in the list of authorized accounts first and removed
 * at the end (S16). Must be called inside a test or a hook.
 */
export async function createTestUser(): Promise<TestUser> {
  await waitForAuth();
  const admin = createAdminClient();
  const email = `user-${randomUUID()}@savepoint.test`;
  const password = `pw-${randomUUID()}`;

  await authorizeEmailForTest(email);
  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (created.error !== null) throw created.error;
  const id = created.data.user.id;
  onTestFinished(async () => {
    await admin.auth.admin.deleteUser(id);
  });

  const client = createPublicClient();
  const signedIn = await client.auth.signInWithPassword({ email, password });
  if (signedIn.error !== null) throw signedIn.error;

  return { id, email, password, client };
}
