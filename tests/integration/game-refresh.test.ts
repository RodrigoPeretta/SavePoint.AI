import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { createTestUser } from '../factories/user';

const CHECK_VIOLATION = '23514';

async function addGame(
  client: SupabaseClient,
  extra: Record<string, unknown> = {},
): Promise<string> {
  const saved = await client
    .from('games')
    .insert({
      title: 'Jogo de Teste',
      platform: 'switch',
      release_precision: 'day',
      release_date: '2027-03-15',
      ownership: 'NAO_TENHO',
      ...extra,
    })
    .select('id')
    .single();
  if (saved.error !== null) throw new Error(saved.error.message);
  return saved.data.id;
}

async function marksOf(
  client: SupabaseClient,
  gameId: string,
): Promise<{ release_date: string | null; counts_as_delay: boolean }[]> {
  const read = await client
    .from('release_history')
    .select('release_date, counts_as_delay')
    .eq('game_id', gameId)
    .order('recorded_at', { ascending: true });
  if (read.error !== null) throw new Error(read.error.message);
  return read.data;
}

// covers SVC-DB-01 (R13, R28)
describe('histórico de lançamento com a marca de adiamento', () => {
  it('R13, R28: cada gravação de lançamento leva a marca ao histórico; regravar só o título não cria entrada', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client);

    const first = await a.client
      .from('games')
      .update({
        release_precision: 'day',
        release_date: '2027-05-20',
        release_counts_as_delay: false,
      })
      .eq('id', id);
    const second = await a.client
      .from('games')
      .update({
        release_precision: 'day',
        release_date: '2027-09-10',
        release_counts_as_delay: true,
      })
      .eq('id', id);
    const title = await a.client
      .from('games')
      .update({ title: 'Só o título' })
      .eq('id', id);

    expect(first.error).toBeNull();
    expect(second.error).toBeNull();
    expect(title.error).toBeNull();
    expect(await marksOf(a.client, id)).toEqual([
      { release_date: '2027-03-15', counts_as_delay: true },
      { release_date: '2027-05-20', counts_as_delay: false },
      { release_date: '2027-09-10', counts_as_delay: true },
    ]);
  });

  it('as colunas novas têm os padrões: sem atualização, sem falhas, sem origem e a marca verdadeira', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client);

    const read = await a.client
      .from('games')
      .select(
        'refreshed_at, failed_sources, release_origin, release_counts_as_delay',
      )
      .eq('id', id)
      .single();

    expect(read.data).toEqual({
      refreshed_at: null,
      failed_sources: [],
      release_origin: null,
      release_counts_as_delay: true,
    });
  });

  it('a conta grava a data da última atualização, a fonte com falha e a origem válidas', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client);

    const saved = await a.client
      .from('games')
      .update({
        refreshed_at: '2026-12-16T15:00:00Z',
        failed_sources: ['igdb'],
        release_origin: 'worldwide:early',
      })
      .eq('id', id);

    expect(saved.error).toBeNull();
    for (const origin of [
      'brazil',
      'north_america',
      'unknown',
      'unspecified',
    ]) {
      const again = await a.client
        .from('games')
        .update({ release_origin: origin })
        .eq('id', id);
      expect(again.error, origin).toBeNull();
    }
  });

  it('fonte com falha fora da lista conhecida é recusada pelo check', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client);

    const saved = await a.client
      .from('games')
      .update({ failed_sources: ['igdb', 'serpapi'] })
      .eq('id', id);

    expect(saved.error?.code).toBe(CHECK_VIOLATION);
  });

  it('origem em formato inválido é recusada pelo check', async () => {
    const a = await createTestUser();
    const id = await addGame(a.client);

    for (const origin of [
      'Brazil',
      'brazil:late',
      'brazil:early:early',
      '',
      'north america',
      'brazil!',
    ]) {
      const saved = await a.client
        .from('games')
        .update({ release_origin: origin })
        .eq('id', id);
      expect(saved.error?.code, origin).toBe(CHECK_VIOLATION);
    }
  });
});
