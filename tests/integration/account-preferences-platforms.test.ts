import { describe, expect, it } from 'vitest';
import { createTestUser } from '../factories/user';

const TABLE = 'account_preferences';

interface Prefs {
  my_platforms: string[] | null;
  sound_enabled: boolean;
}

// covers SVC-PLAT-04 (R6, database part)
describe('Minhas plataformas no banco', () => {
  it('R6: o banco recusa gravar a lista vazia', async () => {
    const a = await createTestUser();

    const saved = await a.client
      .from(TABLE)
      .upsert({ user_id: a.id, my_platforms: [] }, { onConflict: 'user_id' });

    expect(saved.error).not.toBeNull();
    expect(saved.error?.code).toBe('23514');
    expect(saved.error?.message).toMatch(
      /account_preferences_my_platforms_not_empty/,
    );
  });

  it('R6: gravar nulo (padrão) é aceito', async () => {
    const a = await createTestUser();

    const saved = await a.client
      .from(TABLE)
      .upsert({ user_id: a.id, my_platforms: null }, { onConflict: 'user_id' })
      .select()
      .single();

    expect(saved.error).toBeNull();
    expect((saved.data as Prefs).my_platforms).toBeNull();
  });

  it('R6: gravar uma única plataforma é aceito (limite)', async () => {
    const a = await createTestUser();

    const saved = await a.client
      .from(TABLE)
      .upsert(
        { user_id: a.id, my_platforms: ['pc'] },
        { onConflict: 'user_id' },
      )
      .select()
      .single();

    expect(saved.error).toBeNull();
    expect((saved.data as Prefs).my_platforms).toEqual(['pc']);
  });

  it('R6: depois de uma gravação recusada a escolha anterior continua', async () => {
    const a = await createTestUser();
    await a.client
      .from(TABLE)
      .upsert(
        { user_id: a.id, my_platforms: ['pc', 'ps5'] },
        { onConflict: 'user_id' },
      );

    const refused = await a.client
      .from(TABLE)
      .upsert({ user_id: a.id, my_platforms: [] }, { onConflict: 'user_id' });
    const read = await a.client.from(TABLE).select('*').single();

    expect(refused.error).not.toBeNull();
    expect((read.data as Prefs).my_platforms).toEqual(['pc', 'ps5']);
  });
});

// covers SVC-PLAT-05 (R4, database part)
describe('Som no banco', () => {
  it('R4: uma linha inserida sem informar Som nem plataformas nasce com Som desligado e plataformas nulas', async () => {
    const a = await createTestUser();

    const inserted = await a.client.from(TABLE).insert({}).select().single();

    expect(inserted.error).toBeNull();
    expect((inserted.data as Prefs).sound_enabled).toBe(false);
    expect((inserted.data as Prefs).my_platforms).toBeNull();
  });

  it('a conta liga o Som na própria linha e ele fica gravado', async () => {
    const a = await createTestUser();

    const saved = await a.client
      .from(TABLE)
      .upsert(
        { user_id: a.id, sound_enabled: true },
        { onConflict: 'user_id' },
      );
    const read = await a.client.from(TABLE).select('*').single();

    expect(saved.error).toBeNull();
    expect((read.data as Prefs).sound_enabled).toBe(true);
  });
});
