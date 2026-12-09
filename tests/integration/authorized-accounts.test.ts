import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import pg from 'pg';
import { describe, expect, it, onTestFinished } from 'vitest';
import { createTestUser } from '../factories/user';
import { createPublicClient } from '../support/admin-client';
import {
  authorizeEmailForTest,
  deleteAccountByEmail,
  withDb,
} from '../support/authorized-emails';
import { databaseUrl } from '../support/local-env';

function newEmail(prefix: string): string {
  return `${prefix}-${randomUUID()}@savepoint.test`;
}

async function accountCount(email: string): Promise<number> {
  const result = await withDb((db) =>
    db.query('select 1 from auth.users where lower(email) = lower($1)', [
      email,
    ]),
  );
  return result.rowCount ?? 0;
}

async function listedEmails(): Promise<string[]> {
  const result = await withDb((db) =>
    db.query<{ email: string }>(
      'select email from private.authorized_emails order by email',
    ),
  );
  return result.rows.map((row) => row.email);
}

/** Runs `sql` as `role` inside a transaction that is always rolled back. */
async function asRole(
  role: 'anon' | 'authenticated',
  sql: string,
): Promise<void> {
  const client = new pg.Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    await client.query('begin');
    await client.query(`set local role ${role}`);
    await client.query(sql);
  } finally {
    await client.query('rollback').catch(() => undefined);
    await client.end();
  }
}

function cleanupSignUp(email: string): void {
  onTestFinished(async () => {
    await deleteAccountByEmail(email);
  });
}

// covers SVC-ALLOW-01, SVC-ALLOW-02, SVC-ALLOW-03 (needs `npm run env:start` with the hook on)
describe('lista de contas autorizadas e hook before_user_created', () => {
  it('R1: e-mail da lista cria a conta', async () => {
    const email = newEmail('listed');
    await authorizeEmailForTest(email);
    cleanupSignUp(email);

    const result = await createPublicClient().auth.signUp({
      email,
      password: `pw-${randomUUID()}`,
    });

    expect(result.error).toBeNull();
    expect(result.data.user?.email).toBe(email);
    expect(await accountCount(email)).toBe(1);
  });

  it('R1: e-mail fora da lista é recusado com 403 not_authorized e não deixa conta', async () => {
    const email = newEmail('unlisted');
    cleanupSignUp(email);

    const result = await createPublicClient().auth.signUp({
      email,
      password: `pw-${randomUUID()}`,
    });

    expect(result.error).not.toBeNull();
    expect(result.error?.status).toBe(403);
    expect(result.error?.message).toContain('not_authorized');
    expect(result.data.user).toBeNull();
    expect(await accountCount(email)).toBe(0);
  });

  it('R1: a comparação não diferencia maiúsculas e minúsculas', async () => {
    const email = newEmail('listed-case');
    await authorizeEmailForTest(email);
    cleanupSignUp(email);

    const result = await createPublicClient().auth.signUp({
      email: email.toUpperCase(),
      password: `pw-${randomUUID()}`,
    });

    expect(result.error).toBeNull();
    expect(await accountCount(email)).toBe(1);
  });

  it('R1: o limite da lista é o e-mail exato: um vizinho do e-mail da lista é recusado', async () => {
    const email = newEmail('listed-edge');
    await authorizeEmailForTest(email);
    const neighbour = `x${email}`;
    cleanupSignUp(neighbour);

    const result = await createPublicClient().auth.signUp({
      email: neighbour,
      password: `pw-${randomUUID()}`,
    });

    expect(result.error?.status).toBe(403);
    expect(result.error?.message).toContain('not_authorized');
    expect(await accountCount(neighbour)).toBe(0);
  });
});

// covers SVC-ALLOW-04 (S1): the list is unreachable for anon and authenticated
describe('lista de contas autorizadas fora do alcance de anon e authenticated', () => {
  async function apiAttempts(
    client: SupabaseClient,
  ): Promise<{ read: unknown; write: unknown }> {
    const read = await client
      .schema('private')
      .from('authorized_emails')
      .select('email');
    const write = await client
      .schema('private')
      .from('authorized_emails')
      .insert({ email: newEmail('intruder') });
    return { read: read.error, write: write.error };
  }

  it('a API recusa o schema private para o anônimo e para a conta logada', async () => {
    const account = await createTestUser();
    const before = await listedEmails();

    const anon = await apiAttempts(createPublicClient());
    const logged = await apiAttempts(account.client);

    for (const error of [anon.read, anon.write, logged.read, logged.write]) {
      expect(error).not.toBeNull();
    }
    expect(await listedEmails()).toEqual(before);
  });

  it('SQL com o papel anon e com o papel authenticated falha por falta de permissão', async () => {
    const before = await listedEmails();

    for (const role of ['anon', 'authenticated'] as const) {
      await expect(
        asRole(role, 'select email from private.authorized_emails'),
      ).rejects.toThrow(/permission denied/i);
      await expect(
        asRole(
          role,
          `insert into private.authorized_emails (email) values ('intruder@savepoint.test')`,
        ),
      ).rejects.toThrow(/permission denied/i);
    }
    expect(await listedEmails()).toEqual(before);
  });
});

// covers SVC-ALLOW-05 (S3)
describe('lista inicial', () => {
  it('no banco local a lista tem exatamente dev@savepoint.local', async () => {
    expect(await listedEmails()).toEqual(['dev@savepoint.local']);
  });

  it('nenhuma migração insere e-mail na lista', () => {
    const dir = join(process.cwd(), 'supabase', 'migrations');
    const files = readdirSync(dir).filter((file) => file.endsWith('.sql'));

    const inserting = files.filter((file) =>
      /insert\s+into\s+(private\.)?authorized_emails/i.test(
        readFileSync(join(dir, file), 'utf8'),
      ),
    );

    expect(files.some((file) => file.includes('authorized_accounts'))).toBe(
      true,
    );
    expect(inserting).toEqual([]);
  });
});
