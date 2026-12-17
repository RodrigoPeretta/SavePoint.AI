import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestUser } from '../factories/user';
import {
  createScratchDb,
  migrationFile,
  type ScratchDb,
} from '../support/scratch-db';

const open: ScratchDb[] = [];

afterEach(async () => {
  await Promise.all(open.splice(0).map((db) => db.drop()));
});

const MIGRATION = '_score_and_playtime.sql';
const CHECK_VIOLATION = '23514';

// covers SVC-DB-01 (S18)
describe('S18: jogo anterior à migração score_and_playtime', () => {
  it('S18: o jogo continua igual, sem nota, sem tempo e sem identificação, e os cadeados e falhas novos passam a ser aceitos', async () => {
    const target = migrationFile(MIGRATION);
    // F05 state: this migration and every later one are left out.
    const db = await createScratchDb({
      exclude: (file) => file.localeCompare(target) >= 0,
    });
    open.push(db);
    const user = randomUUID();
    await db.query('insert into auth.users (id, email) values ($1, $2)', [
      user,
      'dono@savepoint.test',
    ]);
    await db.query(
      `insert into public.games
         (user_id, title, platform, release_precision, release_date, ownership,
          igdb_id, locked_fields, failed_sources, category_genre)
       values ($1, 'Jogo antigo', 'switch', 'day', '2027-03-15', 'NAO_TENHO',
               101, '{cover}', '{igdb}', 'adventure')`,
      [user],
    );
    const refused = async (sql: string): Promise<unknown> => {
      try {
        await db.query(sql);
        return null;
      } catch (error) {
        return (error as { code?: string }).code ?? 'other';
      }
    };
    // before: the new values are refused by the old checks
    expect(
      await refused(
        `update public.games set locked_fields = '{score}' where title = 'Jogo antigo'`,
      ),
    ).toBe(CHECK_VIOLATION);

    await db.applyMigration(target);

    const read = await db.query(
      `select title, locked_fields, failed_sources, igdb_id, release_date::text as release_date,
              critic_score, critic_score_origin, metacritic_slug,
              playtime_main, playtime_main_extra, playtime_origin, hltb_id
         from public.games`,
    );
    expect(read.rows).toEqual([
      {
        title: 'Jogo antigo',
        locked_fields: ['cover'],
        failed_sources: ['igdb'],
        igdb_id: 101,
        release_date: '2027-03-15',
        critic_score: null,
        critic_score_origin: null,
        metacritic_slug: null,
        playtime_main: null,
        playtime_main_extra: null,
        playtime_origin: null,
        hltb_id: null,
      },
    ]);
    expect(
      await refused(
        `update public.games set locked_fields = '{cover,score,playtime}',
                failed_sources = '{igdb,metacritic,hltb}' where title = 'Jogo antigo'`,
      ),
    ).toBeNull();
    // what the old checks accepted is still accepted, and nothing else is
    expect(
      await refused(
        `update public.games set locked_fields = '{release,cover,category}',
                failed_sources = '{}' where title = 'Jogo antigo'`,
      ),
    ).toBeNull();
    expect(
      await refused(
        `update public.games set locked_fields = '{outro}' where title = 'Jogo antigo'`,
      ),
    ).toBe(CHECK_VIOLATION);
    expect(
      await refused(
        `update public.games set failed_sources = '{outra}' where title = 'Jogo antigo'`,
      ),
    ).toBe(CHECK_VIOLATION);
  });

  it('S18: a migração só acrescenta colunas nulas, sem tabela nova', async () => {
    const db = await createScratchDb();
    open.push(db);

    const columns = await db.query(
      `select column_name, is_nullable, data_type
         from information_schema.columns
        where table_schema = 'public' and table_name = 'games'
          and column_name in ('critic_score', 'critic_score_origin',
            'metacritic_slug', 'playtime_main', 'playtime_main_extra',
            'playtime_origin', 'hltb_id')
        order by column_name`,
    );

    expect(columns.rows).toEqual([
      {
        column_name: 'critic_score',
        is_nullable: 'YES',
        data_type: 'smallint',
      },
      {
        column_name: 'critic_score_origin',
        is_nullable: 'YES',
        data_type: 'text',
      },
      { column_name: 'hltb_id', is_nullable: 'YES', data_type: 'integer' },
      { column_name: 'metacritic_slug', is_nullable: 'YES', data_type: 'text' },
      {
        column_name: 'playtime_main',
        is_nullable: 'YES',
        data_type: 'numeric',
      },
      {
        column_name: 'playtime_main_extra',
        is_nullable: 'YES',
        data_type: 'numeric',
      },
      { column_name: 'playtime_origin', is_nullable: 'YES', data_type: 'text' },
    ]);
  });
});

async function addGame(client: SupabaseClient): Promise<string> {
  const saved = await client
    .from('games')
    .insert({
      title: 'Jogo de Teste',
      platform: 'switch',
      release_precision: 'day',
      release_date: '2027-03-15',
      ownership: 'NAO_TENHO',
    })
    .select('id')
    .single();
  if (saved.error !== null) throw new Error(saved.error.message);
  return saved.data.id;
}

async function update(
  client: SupabaseClient,
  id: string,
  patch: Record<string, unknown>,
): Promise<string | null> {
  const saved = await client.from('games').update(patch).eq('id', id);
  return saved.error === null ? null : saved.error.code;
}

// covers SVC-DB-02 (spec 4.2)
describe('limites das colunas de nota e tempo', () => {
  it('a nota vai de 0 a 100: 0 e 100 são aceitas, -1 e 101 recusadas', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client);

    expect(await update(a.client, id, { critic_score: 0 })).toBeNull();
    expect(await update(a.client, id, { critic_score: 100 })).toBeNull();
    expect(await update(a.client, id, { critic_score: -1 })).toBe(
      CHECK_VIOLATION,
    );
    expect(await update(a.client, id, { critic_score: 101 })).toBe(
      CHECK_VIOLATION,
    );
  });

  it('o tempo é maior que zero: 0 é recusado e 48,7 volta como 48,7', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client);

    expect(await update(a.client, id, { playtime_main: 0 })).toBe(
      CHECK_VIOLATION,
    );
    expect(await update(a.client, id, { playtime_main_extra: 0 })).toBe(
      CHECK_VIOLATION,
    );
    expect(
      await update(a.client, id, {
        playtime_main: 23.6,
        playtime_main_extra: 48.7,
        playtime_origin: 'hltb',
      }),
    ).toBeNull();
    const read = await a.client
      .from('games')
      .select('playtime_main, playtime_main_extra')
      .eq('id', id)
      .single();
    expect(Number(read.data?.playtime_main)).toBe(23.6);
    expect(Number(read.data?.playtime_main_extra)).toBe(48.7);
  });

  it('origem da nota sem nota é recusada; com nota, "platform" e "overall" valem e outra não', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client);

    expect(
      await update(a.client, id, { critic_score_origin: 'platform' }),
    ).toBe(CHECK_VIOLATION);
    expect(
      await update(a.client, id, {
        critic_score: 85,
        critic_score_origin: 'platform',
      }),
    ).toBeNull();
    expect(
      await update(a.client, id, {
        critic_score: 82,
        critic_score_origin: 'overall',
      }),
    ).toBeNull();
    expect(
      await update(a.client, id, {
        critic_score: 82,
        critic_score_origin: 'outra',
      }),
    ).toBe(CHECK_VIOLATION);
  });

  it('origem do tempo sem nenhum dos dois tempos é recusada; com um deles, "hltb" e "igdb" valem e outra não', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client);

    expect(await update(a.client, id, { playtime_origin: 'hltb' })).toBe(
      CHECK_VIOLATION,
    );
    expect(
      await update(a.client, id, {
        playtime_main: 22,
        playtime_origin: 'hltb',
      }),
    ).toBeNull();
    expect(
      await update(a.client, id, {
        playtime_main: 20,
        playtime_main_extra: 30,
        playtime_origin: 'igdb',
      }),
    ).toBeNull();
    expect(
      await update(a.client, id, {
        playtime_main: 20,
        playtime_origin: 'outra',
      }),
    ).toBe(CHECK_VIOLATION);
  });

  it('o endereço do Metacritic aceita letras minúsculas, números, "!" e "-", e recusa barra, maiúscula, vazio e mais de 200 caracteres', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client);

    expect(await update(a.client, id, { metacritic_slug: 'hades' })).toBeNull();
    expect(
      await update(a.client, id, { metacritic_slug: 'resident-evil-4!' }),
    ).toBeNull();
    expect(
      await update(a.client, id, { metacritic_slug: 'a'.repeat(200) }),
    ).toBeNull();
    for (const bad of ['a/b', 'Hades', '', 'a'.repeat(201), '../x']) {
      expect(await update(a.client, id, { metacritic_slug: bad }), bad).toBe(
        CHECK_VIOLATION,
      );
    }
  });

  it('o id do HowLongToBeat é maior que zero', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client);

    expect(await update(a.client, id, { hltb_id: 62941 })).toBeNull();
    expect(await update(a.client, id, { hltb_id: 0 })).toBe(CHECK_VIOLATION);
    expect(await update(a.client, id, { hltb_id: -5 })).toBe(CHECK_VIOLATION);
  });

  it('a conta grava os cadeados score e playtime e as falhas metacritic e hltb, e outro valor é recusado', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client);

    expect(
      await update(a.client, id, {
        locked_fields: ['score', 'playtime'],
        failed_sources: ['igdb', 'metacritic', 'hltb'],
      }),
    ).toBeNull();
    expect(await update(a.client, id, { locked_fields: ['nota'] })).toBe(
      CHECK_VIOLATION,
    );
    expect(await update(a.client, id, { failed_sources: ['outra'] })).toBe(
      CHECK_VIOLATION,
    );
  });

  it('as colunas novas são da conta: outra conta não lê nem grava a nota do jogo', async () => {
    const a = await createTestUser();
    const b = await createTestUser();
    const id = await addGame(a.client);
    await update(a.client, id, { critic_score: 90 });

    const read = await b.client
      .from('games')
      .select('critic_score')
      .eq('id', id);
    const write = await b.client
      .from('games')
      .update({ critic_score: 10 })
      .eq('id', id)
      .select('id');

    expect(read.data).toEqual([]);
    expect(write.data).toEqual([]);
    const own = await a.client
      .from('games')
      .select('critic_score')
      .eq('id', id)
      .single();
    expect(own.data?.critic_score).toBe(90);
  });
});
