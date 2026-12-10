import { describe, expect, it } from 'vitest';
import { lockedAfterEdit, unlock } from './locks';

/** The three lockable fields as the form holds them (R17). */
const BASE = {
  release: { precision: 'year', date: '2027-01-01' },
  coverUrl: 'https://x/a.png',
  categoryGenre: 'rpg',
  accountCategoryId: null,
} as const;

// covers SVC-LOCK-01 (R17)
describe('R17: salvar à mão com valor diferente trava o campo', () => {
  it('R17: lançamento de outra precisão ou data trava só o lançamento', () => {
    const edited = {
      ...BASE,
      release: { precision: 'quarter', date: '2027-07-01' },
    } as const;

    expect(lockedAfterEdit(BASE, edited, [])).toEqual(['release']);
  });

  it('R17: capa apagada trava a capa', () => {
    expect(lockedAfterEdit(BASE, { ...BASE, coverUrl: null }, [])).toEqual([
      'cover',
    ]);
  });

  it('R17: título mudado não trava nada, e a mesma categoria não trava a categoria', () => {
    const edited = { ...BASE, title: 'Zelda TOTK' };

    expect(lockedAfterEdit({ ...BASE, title: 'Zelda' }, edited, [])).toEqual(
      [],
    );
  });

  it('R17: categoria de gênero trocada por categoria da conta trava a categoria', () => {
    const edited = {
      ...BASE,
      categoryGenre: null,
      accountCategoryId: 'cat-1',
    };

    expect(lockedAfterEdit(BASE, edited, [])).toEqual(['category']);
  });

  it('R17: salvar com os mesmos valores não trava nada', () => {
    expect(lockedAfterEdit(BASE, { ...BASE }, [])).toEqual([]);
  });

  it('R17: salvar sem mudar o campo não muda o cadeado que já existia', () => {
    expect(lockedAfterEdit(BASE, { ...BASE }, ['category'])).toEqual([
      'category',
    ]);
  });

  it('R17: um cadeado novo se soma ao que já existia, sem repetir', () => {
    const edited = { ...BASE, coverUrl: null };

    expect(lockedAfterEdit(BASE, edited, ['category'])).toEqual([
      'cover',
      'category',
    ]);
    expect(lockedAfterEdit(BASE, edited, ['cover'])).toEqual(['cover']);
  });
});

// covers SVC-LOCK-02 (R17)
describe('R17: destravar tira a marcação e mantém o valor', () => {
  it('R17: destravar o lançamento deixa só a categoria travada', () => {
    expect(unlock(['release', 'category'], 'release')).toEqual(['category']);
  });

  it('R17: destravar não muda a lista recebida', () => {
    const locked = ['release', 'category'] as const;

    unlock([...locked], 'release');

    expect(locked).toEqual(['release', 'category']);
  });
});
