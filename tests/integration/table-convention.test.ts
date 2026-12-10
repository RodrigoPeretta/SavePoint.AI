import { afterEach, describe, expect, it } from 'vitest';
import { withDb } from '../support/authorized-emails';
import { createScratchDb, type ScratchDb } from '../support/scratch-db';
import { checkTableConvention } from '../support/table-convention';

const open: ScratchDb[] = [];

afterEach(async () => {
  await Promise.all(open.splice(0).map((db) => db.drop()));
});

// covers SVC-GUARD-01 (S5, S6, login-acesso/TD-01)
describe('convenção de dono e RLS nas tabelas de public', () => {
  it('toda tabela de public no banco local segue a convenção e account_preferences é varrida', async () => {
    const report = await withDb((db) => checkTableConvention(db));

    expect(report.tables).toContain('account_preferences');
    expect(report.violations).toEqual([]);
  });

  it('o banco descartável com as migrações também segue a convenção', async () => {
    const db = await createScratchDb();
    open.push(db);

    const report = await checkTableConvention(db);

    expect(report.tables).toContain('account_preferences');
    expect(report.violations).toEqual([]);
  });
});

// covers SVC-GUARD-02: the structural check bites
describe('o teste estrutural aponta uma tabela fora do padrão', () => {
  it('uma tabela sem RLS e sem user_id é apontada pelo nome', async () => {
    const db = await createScratchDb();
    open.push(db);
    await db.query('create table public.rogue_table (id int primary key)');

    const report = await checkTableConvention(db);

    expect(report.tables).toContain('account_preferences');
    expect(report.tables).toContain('rogue_table');
    expect(
      report.violations.some((line) => line.startsWith('rogue_table')),
    ).toBe(true);
    expect(
      report.violations.filter((line) =>
        line.startsWith('account_preferences'),
      ),
    ).toEqual([]);
  });

  it('uma política aberta a anon numa tabela com dono é apontada', async () => {
    const db = await createScratchDb();
    open.push(db);
    await db.query(
      `create policy leaky on public.account_preferences for select to anon using (true)`,
    );

    const report = await checkTableConvention(db);

    expect(
      report.violations.some(
        (line) =>
          line.startsWith('account_preferences') && line.includes('leaky'),
      ),
    ).toBe(true);
  });

  it('uma tabela com RLS desligado é apontada', async () => {
    const db = await createScratchDb();
    open.push(db);
    await db.query(
      'alter table public.account_preferences disable row level security',
    );

    const report = await checkTableConvention(db);

    expect(report.violations).toContain('account_preferences: RLS is off');
  });
});
