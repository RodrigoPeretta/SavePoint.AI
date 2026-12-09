import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { onTestFinished } from 'vitest';
import { createAdminClient, createPublicClient } from '../support/admin-client';

export interface TestUser {
  id: string;
  email: string;
  password: string;
  /** Client already signed in as this user, using the public key. */
  client: SupabaseClient;
}

/**
 * Creates an account in the local stack and deletes it when the test ends (S20).
 * Must be called inside a test or a hook.
 */
export async function createTestUser(): Promise<TestUser> {
  const admin = createAdminClient();
  const email = `user-${randomUUID()}@savepoint.test`;
  const password = `pw-${randomUUID()}`;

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
