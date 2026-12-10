import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { createTestUser } from '../factories/user';
import { withDb } from '../support/authorized-emails';
import { checkTableConvention } from '../support/table-convention';

const CHECK_VIOLATION = '23514';
const FK_VIOLATION = '23503';
const UNIQUE_VIOLATION = '23505';
const RLS_VIOLATION = '42501';

/** A valid `games` row (without owner: it defaults to auth.uid()). */
function game(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    title: 'Jogo de Teste',
    platform: 'switch',
    release_precision: 'tbd',
    release_date: null,
    ownership: 'NAO_TENHO',
    ...extra,
  };
}

async function insertGame(
  client: SupabaseClient,
  extra: Record<string, unknown> = {},
): Promise<{ id: string; error: { code: string; message: string } | null }> {
  const saved = await client
    .from('games')
    .insert(game(extra))
    .select()
    .single();
  return {
    id: (saved.data as { id: string } | null)?.id ?? '',
    error: saved.error,
  };
}

async function insertCategory(
  client: SupabaseClient,
  name: string,
): Promise<{ id: string; error: { code: string; message: string } | null }> {
  const saved = await client
    .from('account_categories')
    .insert({ name, name_key: name.toLowerCase() })
    .select()
    .single();
  return {
    id: (saved.data as { id: string } | null)?.id ?? '',
    error: saved.error,
  };
}

// covers SVC-DB-01 (S15, R3)
describe('jogos e categorias isolados por conta', () => {
  it('a convenção de dono e RLS cobre games e account_categories', async () => {
    const report = await withDb((db) => checkTableConvention(db));

    expect(report.tables).toContain('games');
    expect(report.tables).toContain('account_categories');
    expect(report.violations).toEqual([]);
  });

  it('outra conta não lê, não altera e não apaga os jogos e categorias da primeira', async () => {
    const a = await createTestUser();
    const b = await createTestUser();
    const ownGame = await insertGame(a.client);
    const ownCategory = await insertCategory(a.client, 'Roguelike');
    expect(ownGame.error).toBeNull();
    expect(ownCategory.error).toBeNull();

    const readGames = await b.client.from('games').select();
    const readCategories = await b.client.from('account_categories').select();
    const updated = await b.client
      .from('games')
      .update({ title: 'Invadido' })
      .eq('id', ownGame.id)
      .select();
    const deleted = await b.client
      .from('games')
      .delete()
      .eq('id', ownGame.id)
      .select();
    const deletedCategory = await b.client
      .from('account_categories')
      .delete()
      .eq('id', ownCategory.id)
      .select();

    expect(readGames.data).toEqual([]);
    expect(readCategories.data).toEqual([]);
    expect(updated.data).toEqual([]);
    expect(deleted.data).toEqual([]);
    expect(deletedCategory.data).toEqual([]);
    const still = await a.client.from('games').select().eq('id', ownGame.id);
    expect(still.data).toHaveLength(1);
    expect((still.data?.[0] as { title: string }).title).toBe('Jogo de Teste');
    const stillCategories = await a.client.from('account_categories').select();
    expect(stillCategories.data).toHaveLength(1);
  });

  it('R3: gravar um jogo ou uma categoria com o dono de outra conta é recusado', async () => {
    const a = await createTestUser();
    const b = await createTestUser();

    const asGame = await insertGame(b.client, { user_id: a.id });
    const asCategory = await b.client
      .from('account_categories')
      .insert({ user_id: a.id, name: 'X', name_key: 'x' });

    expect(asGame.error?.code).toBe(RLS_VIOLATION);
    expect(asCategory.error?.code).toBe(RLS_VIOLATION);
  });
});

// covers SVC-DB-02 (R9, S15)
describe('o banco recusa combinações inválidas de jogo', () => {
  it('R9 e demais checks: cada combinação inválida é recusada por check', async () => {
    const a = await createTestUser();
    const category = await insertCategory(a.client, 'Roguelike');
    const invalid: [string, Record<string, unknown>][] = [
      ['ASSINATURA sem serviço', { ownership: 'ASSINATURA' }],
      [
        'serviço OUTRO sem nome',
        { ownership: 'ASSINATURA', subscription_service: 'OUTRO' },
      ],
      [
        'serviço com posse COMPRADO',
        { ownership: 'COMPRADO', subscription_service: 'GAME_PASS' },
      ],
      ['DE_OLHO sem watch_year', { ownership: 'DE_OLHO' }],
      [
        'tbd com data',
        { release_precision: 'tbd', release_date: '2026-01-01' },
      ],
      [
        'month com dia 15',
        { release_precision: 'month', release_date: '2026-03-15' },
      ],
      [
        'quarter em agosto',
        { release_precision: 'quarter', release_date: '2026-08-01' },
      ],
      [
        'categoria de gênero e categoria criada juntas',
        { category_genre: 'adventure', account_category_id: category.id },
      ],
      ['título só com espaços', { title: '   ' }],
    ];

    for (const [label, extra] of invalid) {
      const saved = await insertGame(a.client, extra);
      expect(saved.error?.code, label).toBe(CHECK_VIOLATION);
    }
  });

  it('R9: uma linha válida de cada destino é aceita', async () => {
    const a = await createTestUser();
    const valid: [string, Record<string, unknown>][] = [
      ['De olho', { ownership: 'DE_OLHO', watch_year: 2027 }],
      [
        'Meus jogos',
        {
          ownership: 'COMPRADO',
          purchase_planned: false,
          purchased_on: '2026-12-10',
        },
      ],
      [
        'Assinatura',
        { ownership: 'ASSINATURA', subscription_service: 'GAME_PASS' },
      ],
      [
        'Assinatura Outro',
        {
          ownership: 'ASSINATURA',
          subscription_service: 'OUTRO',
          subscription_service_name: 'Apple Arcade',
        },
      ],
      [
        'Backlog',
        {
          ownership: 'NAO_TENHO',
          backlog_status: 'NA_FILA',
          backlog_added_at: new Date().toISOString(),
        },
      ],
      [
        'lançamentos alinhados',
        { release_precision: 'quarter', release_date: '2026-07-01' },
      ],
    ];

    for (const [label, extra] of valid) {
      const saved = await insertGame(a.client, extra);
      expect(saved.error, label).toBeNull();
    }
  });
});

// covers SVC-DB-03 (R12)
describe('categoria criada só da própria conta e sem repetir nome', () => {
  it('R12: o nome normalizado é único por conta, mas pode repetir em outra conta', async () => {
    const a = await createTestUser();
    const b = await createTestUser();
    expect((await insertCategory(a.client, 'Roguelike')).error).toBeNull();

    const again = await a.client
      .from('account_categories')
      .insert({ name: 'ROGUELIKE', name_key: 'roguelike' });
    const other = await insertCategory(b.client, 'Roguelike');

    expect(again.error?.code).toBe(UNIQUE_VIOLATION);
    expect(other.error).toBeNull();
  });

  it('R12: o jogo só aponta para categoria da própria conta (FK composta)', async () => {
    const a = await createTestUser();
    const b = await createTestUser();
    const categoryB = await insertCategory(b.client, 'Roguelike');
    const categoryA = await insertCategory(a.client, 'Metroidvania');

    const foreign = await insertGame(a.client, {
      account_category_id: categoryB.id,
    });
    const own = await insertGame(a.client, {
      account_category_id: categoryA.id,
    });

    expect(foreign.error?.code).toBe(FK_VIOLATION);
    expect(own.error).toBeNull();
  });

  it('R12: o nome da categoria tem de 1 a 40 caracteres', async () => {
    const a = await createTestUser();

    const empty = await a.client
      .from('account_categories')
      .insert({ name: '   ', name_key: '' });
    const tooLong = await a.client
      .from('account_categories')
      .insert({ name: 'x'.repeat(41), name_key: 'x'.repeat(41) });
    const limit = await a.client
      .from('account_categories')
      .insert({ name: 'y'.repeat(40), name_key: 'y'.repeat(40) });

    expect(empty.error?.code).toBe(CHECK_VIOLATION);
    expect(tooLong.error?.code).toBe(CHECK_VIOLATION);
    expect(limit.error).toBeNull();
  });
});

// covers SVC-DB-04 (R5, database part with games)
describe('jogo de plataforma removida não muda', () => {
  it('R5: tirar o 3DS de Minhas plataformas deixa o jogo do 3DS igual, com o mesmo updated_at', async () => {
    const a = await createTestUser();
    await a.client
      .from('account_preferences')
      .upsert(
        { user_id: a.id, my_platforms: ['3ds', 'pc'] },
        { onConflict: 'user_id' },
      );
    const created = await insertGame(a.client, { platform: '3ds' });
    expect(created.error).toBeNull();
    const before = await a.client.from('games').select().eq('id', created.id);

    const saved = await a.client
      .from('account_preferences')
      .upsert(
        { user_id: a.id, my_platforms: ['pc'] },
        { onConflict: 'user_id' },
      );
    const after = await a.client.from('games').select().eq('id', created.id);

    expect(saved.error).toBeNull();
    expect(after.data).toEqual(before.data);
    expect((after.data?.[0] as { platform: string }).platform).toBe('3ds');
  });
});
