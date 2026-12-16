import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createScratchDb,
  migrationFile,
  type ScratchDb,
} from '../support/scratch-db';

const open: ScratchDb[] = [];

afterEach(async () => {
  await Promise.all(open.splice(0).map((db) => db.drop()));
});

const GAME_REFRESH = '_game_refresh.sql';

interface Row {
  title: string;
  release_origin: string | null;
  locked_fields: string[];
  category_genre: string | null;
  account_category_id: string | null;
}

// covers SVC-DB-02 (S19)
describe('S19: jogos anteriores à F05 na migração game_refresh', () => {
  it('S19: origem não registrada, cadeado da categoria criada e nenhuma entrada nova no histórico', async () => {
    const refresh = migrationFile(GAME_REFRESH);
    // F04 state: the F05 migration and every later one are left out.
    const db = await createScratchDb({
      exclude: (file) => file.localeCompare(refresh) >= 0,
    });
    open.push(db);
    const user = randomUUID();
    const category = randomUUID();
    await db.query('insert into auth.users (id, email) values ($1, $2)', [
      user,
      'dono@savepoint.test',
    ]);
    await db.query(
      `insert into public.account_categories (id, user_id, name, name_key)
       values ($1, $2, 'Roguelike', 'roguelike')`,
      [category, user],
    );
    const insert = `
      insert into public.games
        (user_id, title, platform, release_precision, release_date, ownership,
         igdb_id, locked_fields, category_genre, account_category_id)
      values ($1, $2, 'switch', $3, $4, 'NAO_TENHO', $5, $6::text[], $7, $8)`;
    const rows: [
      string,
      string,
      string | null,
      number | null,
      string,
      string | null,
      string | null,
    ][] = [
      ['A ligado com data', 'day', '2027-03-15', 101, '{}', 'adventure', null],
      [
        'B ligado com cadeado no lancamento',
        'day',
        '2027-03-15',
        102,
        '{release}',
        'adventure',
        null,
      ],
      [
        'C ligado com categoria criada',
        'day',
        '2027-03-15',
        103,
        '{cover}',
        null,
        category,
      ],
      [
        'D ligado com categoria criada ja travada',
        'day',
        '2027-03-15',
        104,
        '{category}',
        null,
        category,
      ],
      [
        'E sem IGDB com categoria criada',
        'day',
        '2027-03-15',
        null,
        '{}',
        null,
        category,
      ],
      ['F ligado com TBD', 'tbd', null, 105, '{}', 'adventure', null],
    ];
    for (const [title, precision, date, igdb, locked, genre, account] of rows) {
      await db.query(insert, [
        user,
        title,
        precision,
        date,
        igdb,
        locked,
        genre,
        account,
      ]);
    }
    const before = await db.query(
      'select count(*)::int as n from public.release_history',
    );

    await db.applyMigration(refresh);

    const read = await db.query(
      `select title, release_origin, locked_fields, category_genre, account_category_id
         from public.games order by title`,
    );
    const byTitle = new Map(
      (read.rows as Row[]).map((row) => [row.title.slice(0, 1), row]),
    );
    expect(byTitle.get('A')?.release_origin).toBe('unknown');
    expect(byTitle.get('B')?.release_origin).toBeNull();
    expect(byTitle.get('B')?.locked_fields).toEqual(['release']);
    expect(byTitle.get('C')?.locked_fields).toEqual(['cover', 'category']);
    expect(byTitle.get('D')?.locked_fields).toEqual(['category']);
    expect(byTitle.get('E')?.release_origin).toBeNull();
    expect(byTitle.get('E')?.locked_fields).toEqual([]);
    expect(byTitle.get('F')?.release_origin).toBeNull();
    expect(byTitle.get('F')?.locked_fields).toEqual([]);

    const after = await db.query(
      `select count(*)::int as n,
              bool_and(counts_as_delay) as all_may_count
         from public.release_history`,
    );
    expect(after.rows[0]).toEqual({
      n: (before.rows[0] as { n: number }).n,
      all_may_count: true,
    });
  });

  it('as colunas novas existem, sem tabela nova, e o trigger continua security invoker', async () => {
    const db = await createScratchDb();
    open.push(db);

    const columns = await db.query(
      `select table_name || '.' || column_name as name
         from information_schema.columns
        where table_schema = 'public'
          and (table_name, column_name) in (
            ('games', 'refreshed_at'),
            ('games', 'failed_sources'),
            ('games', 'release_origin'),
            ('games', 'release_counts_as_delay'),
            ('release_history', 'counts_as_delay'))
        order by 1`,
    );
    const functions = await db.query(
      `select p.proname, p.prosecdef
         from pg_proc p
         join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'record_release_history'`,
    );

    expect(columns.rows).toEqual([
      { name: 'games.failed_sources' },
      { name: 'games.refreshed_at' },
      { name: 'games.release_counts_as_delay' },
      { name: 'games.release_origin' },
      { name: 'release_history.counts_as_delay' },
    ]);
    expect(functions.rows).toEqual([
      { proname: 'record_release_history', prosecdef: false },
    ]);
  });
});
