import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createScratchDb,
  migrationFile,
  type ScratchDb,
} from '../support/scratch-db';
import { checkTableConvention } from '../support/table-convention';

const open: ScratchDb[] = [];

afterEach(async () => {
  await Promise.all(open.splice(0).map((db) => db.drop()));
});

const GAME_DETAIL = '_game_detail.sql';

// covers SVC-HIST-02 (R13)
describe('R13: jogos já cadastrados ganham a entrada inicial na migração', () => {
  it('R13: cada jogo da F03 fica com 1 entrada, com a precisão, a data e recorded_at = created_at', async () => {
    const detail = migrationFile(GAME_DETAIL);
    // F03 state: the F04 migration and every later one are left out (a later
    // migration may redefine what F04 creates, e.g. undo_completion in H-01).
    const db = await createScratchDb({
      exclude: (file) => file.localeCompare(detail) >= 0,
    });
    open.push(db);
    const user = randomUUID();
    await db.query('insert into auth.users (id, email) values ($1, $2)', [
      user,
      'dono@savepoint.test',
    ]);
    const insert = `
      insert into public.games
        (user_id, title, platform, release_precision, release_date, ownership, created_at)
      values ($1, $2, 'switch', $3, $4, 'NAO_TENHO', $5)
      returning id`;
    const first = await db.query(insert, [
      user,
      'Primeiro',
      'month',
      '2027-03-01',
      '2026-11-01T10:00:00Z',
    ]);
    const second = await db.query(insert, [
      user,
      'Segundo',
      'tbd',
      null,
      '2026-12-05T18:30:00Z',
    ]);
    const firstId = (first.rows[0] as { id: string }).id;
    const secondId = (second.rows[0] as { id: string }).id;

    await db.applyMigration(detail);

    const history = await db.query(
      `select h.game_id, h.release_precision, h.release_date::text as release_date,
              (h.recorded_at = g.created_at) as same_instant
         from public.release_history h
         join public.games g on g.id = h.game_id
        order by g.created_at`,
    );
    expect(history.rows).toEqual([
      {
        game_id: firstId,
        release_precision: 'month',
        release_date: '2027-03-01',
        same_instant: true,
      },
      {
        game_id: secondId,
        release_precision: 'tbd',
        release_date: null,
        same_instant: true,
      },
    ]);
  });
});

// covers SVC-DB-01 (S14, R2)
describe('tabelas novas seguem a convenção de dono e RLS', () => {
  it('R2: release_history e game_completions passam na convenção', async () => {
    const db = await createScratchDb();
    open.push(db);

    const report = await checkTableConvention(db);

    expect(report.tables).toContain('release_history');
    expect(report.tables).toContain('game_completions');
    expect(
      report.violations.filter(
        (line) =>
          line.startsWith('release_history') ||
          line.startsWith('game_completions'),
      ),
    ).toEqual([]);
    expect(report.violations).toEqual([]);
  });

  it('S14: anon não executa complete_game nem undo_completion', async () => {
    const db = await createScratchDb();
    open.push(db);
    const id = randomUUID();

    const complete = (): Promise<unknown> =>
      db.asAnon((run) =>
        run(
          `select public.complete_game($1::uuid, '2026-11-01'::date, null, null)`,
          [id],
        ),
      );
    const undo = (): Promise<unknown> =>
      db.asAnon((run) => run(`select public.undo_completion($1::uuid)`, [id]));

    // one after the other: both share one connection
    await expect(complete()).rejects.toThrow(/permission denied/i);
    await expect(undo()).rejects.toThrow(/permission denied/i);
  });

  it('S14: as funções rodam sob o RLS de quem chama (security invoker)', async () => {
    const db = await createScratchDb();
    open.push(db);

    const functions = await db.query(
      `select p.proname, p.prosecdef
         from pg_proc p
         join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public'
          and p.proname in ('complete_game', 'undo_completion')
        order by p.proname`,
    );

    expect(functions.rows).toEqual([
      { proname: 'complete_game', prosecdef: false },
      { proname: 'undo_completion', prosecdef: false },
    ]);
  });
});
