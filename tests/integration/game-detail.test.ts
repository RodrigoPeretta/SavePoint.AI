import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { createTestUser, type TestUser } from '../factories/user';
import { createAdminClient, createPublicClient } from '../support/admin-client';

const CHECK_VIOLATION = '23514';
const RAISE_EXCEPTION = 'P0001';
const NO_DATA_FOUND = 'P0002';

interface DbError {
  code: string;
  message: string;
}

async function addGame(
  client: SupabaseClient,
  extra: Record<string, unknown> = {},
): Promise<string> {
  const saved = await client
    .from('games')
    .insert({
      title: 'Jogo de Teste',
      platform: 'switch',
      release_precision: 'tbd',
      release_date: null,
      ownership: 'NAO_TENHO',
      ...extra,
    })
    .select('id')
    .single();
  if (saved.error !== null) throw new Error(saved.error.message);
  return saved.data.id;
}

async function rowOf(
  client: SupabaseClient,
  id: string,
): Promise<Record<string, unknown>> {
  const read = await client.from('games').select().eq('id', id).single();
  if (read.error !== null) throw new Error(read.error.message);
  return read.data as Record<string, unknown>;
}

async function complete(
  client: SupabaseClient,
  gameId: string,
  month = '2026-11-01',
  rating: number | null = null,
  comment: string | null = null,
): Promise<{ data: unknown; error: DbError | null }> {
  return client.rpc('complete_game', {
    p_game_id: gameId,
    p_month: month,
    p_rating: rating,
    p_comment: comment,
  });
}

async function completionsOf(
  client: SupabaseClient,
  gameId: string,
): Promise<
  {
    id: string;
    completed_month: string;
    rating: number | null;
    comment: string | null;
  }[]
> {
  const read = await client
    .from('game_completions')
    .select()
    .eq('game_id', gameId)
    .order('created_at', { ascending: true });
  if (read.error !== null) throw new Error(read.error.message);
  return read.data as {
    id: string;
    completed_month: string;
    rating: number | null;
    comment: string | null;
  }[];
}

async function historyOf(
  client: SupabaseClient,
  gameId: string,
): Promise<
  {
    release_precision: string;
    release_date: string | null;
    recorded_at: string;
  }[]
> {
  const read = await client
    .from('release_history')
    .select('release_precision, release_date, recorded_at')
    .eq('game_id', gameId)
    .order('recorded_at', { ascending: true })
    .order('id', { ascending: true });
  if (read.error !== null) throw new Error(read.error.message);
  return read.data;
}

// covers SVC-HIST-01 (R13)
describe('histórico de lançamento pelo banco', () => {
  it('R13: o cadastro e cada mudança de lançamento entram no histórico; o título não', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client, {
      release_precision: 'month',
      release_date: '2027-03-01',
    });

    await a.client.from('games').update({ title: 'Outro título' }).eq('id', id);
    await a.client
      .from('games')
      .update({ release_precision: 'day', release_date: '2027-03-20' })
      .eq('id', id);
    await a.client
      .from('games')
      .update({ release_precision: 'tbd', release_date: null })
      .eq('id', id);

    const history = await historyOf(a.client, id);
    expect(
      history.map((entry) => [entry.release_precision, entry.release_date]),
    ).toEqual([
      ['month', '2027-03-01'],
      ['day', '2027-03-20'],
      ['tbd', null],
    ]);
    const times = history.map((entry) => Date.parse(entry.recorded_at));
    expect(times.every((time) => Number.isFinite(time))).toBe(true);
    expect(times).toEqual(times.toSorted((x, y) => x - y));
  });

  it('R13: regravar o mesmo lançamento não cria entrada', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client, {
      release_precision: 'year',
      release_date: '2027-01-01',
    });

    await a.client
      .from('games')
      .update({
        release_precision: 'year',
        release_date: '2027-01-01',
        cover_url: 'https://x/a.png',
      })
      .eq('id', id);

    expect(await historyOf(a.client, id)).toHaveLength(1);
  });

  it('R13: mudar só a precisão, com a mesma data, entra no histórico', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client, {
      release_precision: 'year',
      release_date: '2027-01-01',
    });

    await a.client
      .from('games')
      .update({ release_precision: 'month', release_date: '2027-01-01' })
      .eq('id', id);

    const history = await historyOf(a.client, id);
    expect(history.map((entry) => entry.release_precision)).toEqual([
      'year',
      'month',
    ]);
  });
});

// covers SVC-HIST-03 (R2, R3)
describe('histórico só da própria conta', () => {
  it('R3: outra conta não lê o histórico e não grava entrada para o jogo', async () => {
    const a = await createTestUser();
    const b = await createTestUser();
    const id = await addGame(a.client, {
      release_precision: 'year',
      release_date: '2027-01-01',
    });
    expect(await historyOf(a.client, id)).toHaveLength(1);

    const read = await b.client
      .from('release_history')
      .select()
      .eq('game_id', id);
    const insert = await b.client
      .from('release_history')
      .insert({ game_id: id, release_precision: 'tbd', release_date: null });
    const asOwner = await b.client.from('release_history').insert({
      game_id: id,
      user_id: a.id,
      release_precision: 'tbd',
      release_date: null,
    });

    expect(read.error).toBeNull();
    expect(read.data).toEqual([]);
    expect(insert.error).not.toBeNull();
    expect(asOwner.error).not.toBeNull();
    expect(await historyOf(a.client, id)).toHaveLength(1);
  });
});

// covers SVC-DB-01 (S14, R2): isolation and execution on the live stack
describe('tabelas novas isoladas por conta', () => {
  it('R2: outra conta não lê nem altera as zeradas e o histórico, e anon não executa as funções', async () => {
    const a = await createTestUser();
    const b = await createTestUser();
    const id = await addGame(a.client);
    const done = await complete(a.client, id, '2026-11-01', 8, 'Ótimo');
    expect(done.error).toBeNull();

    const read = await b.client
      .from('game_completions')
      .select()
      .eq('game_id', id);
    const updated = await b.client
      .from('game_completions')
      .update({ rating: 1 })
      .eq('game_id', id)
      .select();
    const deleted = await b.client
      .from('game_completions')
      .delete()
      .eq('game_id', id)
      .select();
    const anon = createPublicClient();
    const anonComplete = await complete(anon, id);
    const anonUndo = await anon.rpc('undo_completion', { p_game_id: id });
    const anonRead = await anon.from('game_completions').select();

    expect(read.data).toEqual([]);
    expect(updated.data).toEqual([]);
    expect(deleted.data).toEqual([]);
    expect(await completionsOf(a.client, id)).toHaveLength(1);
    expect(anonComplete.error).not.toBeNull();
    expect(anonUndo.error).not.toBeNull();
    expect(anonRead.data ?? []).toEqual([]);
  });
});

// covers SVC-DB-02 (R20, R22, R23, S14)
describe('o banco recusa valores fora das regras', () => {
  async function accountWithGame(extra: Record<string, unknown> = {}): Promise<{
    user: TestUser;
    id: string;
  }> {
    const user = await createTestUser();
    return { user, id: await addGame(user.client, extra) };
  }

  it('S14: locked_fields só aceita release, cover e category', async () => {
    const { user, id } = await accountWithGame();

    const refused = await user.client
      .from('games')
      .update({ locked_fields: ['title'] })
      .eq('id', id);
    const accepted = await user.client
      .from('games')
      .update({ locked_fields: ['release', 'cover'] })
      .eq('id', id);

    expect(refused.error?.code).toBe(CHECK_VIOLATION);
    expect(accepted.error).toBeNull();
    expect((await rowOf(user.client, id)).locked_fields).toEqual([
      'release',
      'cover',
    ]);
  });

  it('R20: zerada com nota, comentário ou mês fora da regra é recusada', async () => {
    const { user, id } = await accountWithGame();
    const invalid: [string, Record<string, unknown>][] = [
      ['nota 11', { rating: 11 }],
      ['nota -1', { rating: -1 }],
      ['comentário de 141 caracteres', { comment: 'a'.repeat(141) }],
      ['comentário só com espaços', { comment: '   ' }],
      ['mês com dia 15', { completed_month: '2026-03-15' }],
      ['mês antes de 1970', { completed_month: '1969-12-01' }],
    ];

    for (const [label, extra] of invalid) {
      const saved = await user.client
        .from('game_completions')
        .insert({ game_id: id, completed_month: '2026-03-01', ...extra });
      expect(saved.error?.code, label).toBe(CHECK_VIOLATION);
    }
    expect(await completionsOf(user.client, id)).toEqual([]);
  });

  it('R20: nota 0, comentário de 140 caracteres e o mês jan/1970 são aceitos', async () => {
    const { user, id } = await accountWithGame();

    const zero = await user.client.from('game_completions').insert({
      game_id: id,
      completed_month: '2026-03-01',
      rating: 0,
      comment: 'a'.repeat(140),
    });
    const first = await user.client
      .from('game_completions')
      .insert({ game_id: id, completed_month: '1970-01-01' });

    expect(zero.error).toBeNull();
    expect(first.error).toBeNull();
  });

  it('R22: Abandonado sem mês é recusado', async () => {
    const { user, id } = await accountWithGame({
      backlog_status: 'NA_FILA',
      backlog_added_at: new Date().toISOString(),
    });

    const refused = await user.client
      .from('games')
      .update({ backlog_status: 'ABANDONADO' })
      .eq('id', id);
    const accepted = await user.client
      .from('games')
      .update({ backlog_status: 'ABANDONADO', abandoned_month: '2026-11-01' })
      .eq('id', id);
    const misaligned = await user.client
      .from('games')
      .update({ abandoned_month: '2026-11-15' })
      .eq('id', id);

    expect(refused.error?.code).toBe(CHECK_VIOLATION);
    expect(accepted.error).toBeNull();
    expect(misaligned.error?.code).toBe(CHECK_VIOLATION);
  });

  it('R23: data de saída do catálogo só com posse Assinatura', async () => {
    const bought = await accountWithGame({
      ownership: 'COMPRADO',
      purchase_planned: false,
      purchased_on: '2026-12-01',
    });
    const subscribed = await accountWithGame({
      ownership: 'ASSINATURA',
      subscription_service: 'GAME_PASS',
    });

    const refused = await bought.user.client
      .from('games')
      .update({ subscription_ends_on: '2027-01-31' })
      .eq('id', bought.id);
    const accepted = await subscribed.user.client
      .from('games')
      .update({ subscription_ends_on: '2027-01-31' })
      .eq('id', subscribed.id);

    expect(refused.error?.code).toBe(CHECK_VIOLATION);
    expect(accepted.error).toBeNull();
  });

  it('R20: Zerado por update direto, sem o status anterior, é recusado', async () => {
    const { user, id } = await accountWithGame();

    const refused = await user.client
      .from('games')
      .update({ backlog_status: 'ZERADO' })
      .eq('id', id);

    expect(refused.error?.code).toBe(CHECK_VIOLATION);
    expect((await rowOf(user.client, id)).backlog_status).toBeNull();
  });
});

// covers SVC-DB-03 (R20)
describe('complete_game grava a zerada e o status juntos', () => {
  it('R20: jogo fora do backlog vira Zerado com status anterior FORA e uma zerada', async () => {
    const a = await createTestUser();
    const x = await addGame(a.client);

    const done = await complete(a.client, x, '2026-11-01', 8, 'Ótimo');

    expect(done.error).toBeNull();
    const row = await rowOf(a.client, x);
    expect(row.backlog_status).toBe('ZERADO');
    expect(row.pre_completion_status).toBe('FORA');
    const completions = await completionsOf(a.client, x);
    expect(completions).toHaveLength(1);
    expect(completions[0]).toMatchObject({
      completed_month: '2026-11-01',
      rating: 8,
      comment: 'Ótimo',
    });
    expect(done.data).toBe(completions[0]?.id);
  });

  it('R20: o status anterior guardado é o de cada status de origem', async () => {
    const a = await createTestUser();
    const queued = await addGame(a.client, {
      backlog_status: 'NA_FILA',
      backlog_added_at: new Date().toISOString(),
    });
    const playing = await addGame(a.client, { backlog_status: 'JOGANDO' });
    const abandoned = await addGame(a.client, {
      backlog_status: 'ABANDONADO',
      abandoned_month: '2026-10-01',
    });

    for (const id of [queued, playing, abandoned]) {
      expect((await complete(a.client, id)).error).toBeNull();
    }

    expect((await rowOf(a.client, queued)).pre_completion_status).toBe(
      'NA_FILA',
    );
    expect((await rowOf(a.client, playing)).pre_completion_status).toBe(
      'JOGANDO',
    );
    expect((await rowOf(a.client, abandoned)).pre_completion_status).toBe(
      'ABANDONADO',
    );
  });

  it('R20: jogo já Zerado é recusado com P0001 e nada muda', async () => {
    const a = await createTestUser();
    const y = await addGame(a.client);
    expect((await complete(a.client, y)).error).toBeNull();

    const again = await complete(a.client, y, '2026-10-01', 5);

    expect(again.error?.code).toBe(RAISE_EXCEPTION);
    expect(await completionsOf(a.client, y)).toHaveLength(1);
  });

  it('R20: jogo de outra conta é recusado com P0002 e nada muda nele', async () => {
    const a = await createTestUser();
    const b = await createTestUser();
    const z = await addGame(b.client);

    const refused = await complete(a.client, z);

    expect(refused.error?.code).toBe(NO_DATA_FOUND);
    expect((await rowOf(b.client, z)).backlog_status).toBeNull();
    expect(await completionsOf(b.client, z)).toEqual([]);
  });

  it('R20: valor fora da regra faz a função falhar sem mudar o status', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client);

    const refused = await complete(a.client, id, '2026-11-01', 11);

    expect(refused.error).not.toBeNull();
    expect((await rowOf(a.client, id)).backlog_status).toBeNull();
    expect(await completionsOf(a.client, id)).toEqual([]);
  });
});

// covers SVC-DB-04 (R21)
describe('undo_completion apaga só a última zerada', () => {
  it('R21: volta ao status anterior e deixa a zerada mais antiga', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client);
    expect((await complete(a.client, id, '2026-01-01', 6)).error).toBeNull();
    // Jogar de novo (spec 4.4)
    await a.client
      .from('games')
      .update({
        backlog_status: 'JOGANDO',
        pre_completion_status: null,
        started_on: '2026-02-01',
      })
      .eq('id', id);
    expect((await complete(a.client, id, '2026-03-01', 9)).error).toBeNull();
    expect((await rowOf(a.client, id)).pre_completion_status).toBe('JOGANDO');

    const undone = await a.client.rpc('undo_completion', { p_game_id: id });

    expect(undone.error).toBeNull();
    const row = await rowOf(a.client, id);
    expect(row.backlog_status).toBe('JOGANDO');
    expect(row.pre_completion_status).toBeNull();
    const left = await completionsOf(a.client, id);
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({ completed_month: '2026-01-01', rating: 6 });
  });

  it('R21: desfazer a zerada de um jogo que veio de fora do backlog o deixa fora do backlog', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client);
    expect((await complete(a.client, id)).error).toBeNull();

    const undone = await a.client.rpc('undo_completion', { p_game_id: id });

    expect(undone.error).toBeNull();
    const row = await rowOf(a.client, id);
    expect(row.backlog_status).toBeNull();
    expect(row.pre_completion_status).toBeNull();
    expect(await completionsOf(a.client, id)).toEqual([]);
  });

  it('R21: jogo que não está Zerado é recusado com P0001 e nada muda', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client, {
      backlog_status: 'NA_FILA',
      backlog_added_at: new Date().toISOString(),
    });

    const refused = await a.client.rpc('undo_completion', { p_game_id: id });

    expect(refused.error?.code).toBe(RAISE_EXCEPTION);
    expect((await rowOf(a.client, id)).backlog_status).toBe('NA_FILA');
  });

  it('R21: jogo de outra conta é recusado com P0002', async () => {
    const a = await createTestUser();
    const b = await createTestUser();
    const id = await addGame(b.client);
    expect((await complete(b.client, id)).error).toBeNull();

    const refused = await a.client.rpc('undo_completion', { p_game_id: id });

    expect(refused.error?.code).toBe(NO_DATA_FOUND);
    expect(await completionsOf(b.client, id)).toHaveLength(1);
  });
});

// covers SVC-DB-05 (R24)
describe('excluir apaga jogo, histórico e zeradas', () => {
  it('R24: a cascata leva o histórico e as zeradas do jogo', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client, {
      release_precision: 'year',
      release_date: '2027-01-01',
    });
    await a.client
      .from('games')
      .update({ release_precision: 'month', release_date: '2027-03-01' })
      .eq('id', id);
    expect((await complete(a.client, id)).error).toBeNull();
    expect(await historyOf(a.client, id)).toHaveLength(2);
    expect(await completionsOf(a.client, id)).toHaveLength(1);

    const deleted = await a.client.from('games').delete().eq('id', id);

    expect(deleted.error).toBeNull();
    const game = await a.client.from('games').select().eq('id', id);
    expect(game.data).toEqual([]);
    const admin = createAdminClient();
    const history = await admin
      .from('release_history')
      .select('id')
      .eq('game_id', id);
    const completions = await admin
      .from('game_completions')
      .select('id')
      .eq('game_id', id);
    expect(history.error).toBeNull();
    expect(history.data).toEqual([]);
    expect(completions.error).toBeNull();
    expect(completions.data).toEqual([]);
  });
});
