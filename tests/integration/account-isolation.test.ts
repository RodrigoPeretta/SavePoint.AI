import { describe, expect, it } from 'vitest';
import { createTestUser, type TestUser } from '../factories/user';
import { createPublicClient } from '../support/admin-client';
import { withDb } from '../support/authorized-emails';

const TABLE = 'account_preferences';

interface Prefs {
  user_id: string;
  created_at: string;
  updated_at: string;
}

async function ownRow(user: TestUser): Promise<Prefs> {
  const result = await user.client.from(TABLE).select('*').single();
  expect(result.error).toBeNull();
  return result.data as Prefs;
}

async function rowsOf(userId: string): Promise<number> {
  const result = await withDb((db) =>
    db.query(`select 1 from public.${TABLE} where user_id = $1`, [userId]),
  );
  return result.rowCount ?? 0;
}

async function createAccountWithPrefs(): Promise<TestUser> {
  const account = await createTestUser();
  const inserted = await account.client.from(TABLE).insert({});
  expect(inserted.error).toBeNull();
  return account;
}

// covers SVC-OWNER-01, SVC-OWNER-02 (R3, S5)
describe('dono do dado em account_preferences', () => {
  it('R3: gravado sem dono, o dono é a conta logada', async () => {
    const a = await createTestUser();

    const inserted = await a.client.from(TABLE).insert({}).select().single();

    expect(inserted.error).toBeNull();
    expect((inserted.data as Prefs).user_id).toBe(a.id);
    expect(await rowsOf(a.id)).toBe(1);
  });

  it('R3: gravado com o próprio id como dono é aceito (limite)', async () => {
    const a = await createTestUser();

    const inserted = await a.client
      .from(TABLE)
      .insert({ user_id: a.id })
      .select()
      .single();

    expect(inserted.error).toBeNull();
    expect((inserted.data as Prefs).user_id).toBe(a.id);
  });

  it('R3: gravado com o dono de outra conta é recusado por política (RLS)', async () => {
    const a = await createTestUser();
    const b = await createTestUser();

    const inserted = await a.client.from(TABLE).insert({ user_id: b.id });

    expect(inserted.error).not.toBeNull();
    expect(inserted.error?.code).toBe('42501');
    expect(inserted.error?.message).toMatch(/row-level security/i);
    expect(await rowsOf(b.id)).toBe(0);
  });

  it('R3: a conta não grava uma segunda linha de preferências (uma por conta)', async () => {
    const a = await createAccountWithPrefs();

    const again = await a.client.from(TABLE).insert({});

    expect(again.error).not.toBeNull();
    expect(again.error?.code).toBe('23505');
    expect(await rowsOf(a.id)).toBe(1);
  });
});

// covers SVC-ISO-01..05 (R2)
describe('isolamento por conta em account_preferences', () => {
  it('R2: uma conta não lê dados de outra', async () => {
    const a = await createAccountWithPrefs();
    const b = await createTestUser();

    const read = await b.client.from(TABLE).select('*').eq('user_id', a.id);

    expect(read.error).toBeNull();
    expect(read.data).toEqual([]);
  });

  it('R2: uma conta não altera dados de outra', async () => {
    const a = await createAccountWithPrefs();
    const b = await createTestUser();
    const original = await ownRow(a);

    const update = await b.client
      .from(TABLE)
      .update({ updated_at: '2000-01-01T00:00:00Z' })
      .eq('user_id', a.id)
      .select();

    expect(update.error).toBeNull();
    expect(update.data).toEqual([]);
    expect((await ownRow(a)).updated_at).toBe(original.updated_at);
  });

  it('R2: uma conta não apaga dados de outra', async () => {
    const a = await createAccountWithPrefs();
    const b = await createTestUser();

    const removed = await b.client
      .from(TABLE)
      .delete()
      .eq('user_id', a.id)
      .select();

    expect(removed.error).toBeNull();
    expect(removed.data).toEqual([]);
    expect((await ownRow(a)).user_id).toBe(a.id);
  });

  it('R2: sem login, nenhum dado', async () => {
    const a = await createAccountWithPrefs();

    const read = await createPublicClient().from(TABLE).select('*');

    const rows = read.data ?? [];
    expect(rows.filter((row: Prefs) => row.user_id === a.id)).toEqual([]);
    expect(rows).toEqual([]);
  });

  it('R2: sem login, a gravação é recusada', async () => {
    const inserted = await createPublicClient().from(TABLE).insert({});

    expect(inserted.error).not.toBeNull();
  });

  it('R2: a conta lê e altera o próprio dado', async () => {
    const a = await createAccountWithPrefs();
    const original = await ownRow(a);
    const later = '2031-05-06T07:08:09.000Z';

    const update = await a.client
      .from(TABLE)
      .update({ updated_at: later })
      .eq('user_id', a.id)
      .select();

    expect(original.user_id).toBe(a.id);
    expect(update.error).toBeNull();
    expect(update.data).toHaveLength(1);
    expect(new Date((await ownRow(a)).updated_at).toISOString()).toBe(later);
  });

  it('R2: a conta não passa a linha para outra conta trocando o dono', async () => {
    const a = await createAccountWithPrefs();
    const b = await createTestUser();

    const moved = await a.client
      .from(TABLE)
      .update({ user_id: b.id })
      .eq('user_id', a.id);

    expect(moved.error).not.toBeNull();
    expect(await rowsOf(b.id)).toBe(0);
    expect(await rowsOf(a.id)).toBe(1);
  });

  it('R2: a conta apaga o próprio dado', async () => {
    const a = await createAccountWithPrefs();

    const removed = await a.client
      .from(TABLE)
      .delete()
      .eq('user_id', a.id)
      .select();

    expect(removed.error).toBeNull();
    expect(removed.data).toHaveLength(1);
    expect(await rowsOf(a.id)).toBe(0);
  });
});
