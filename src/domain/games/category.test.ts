import { describe, expect, it } from 'vitest';
import { checkNewCategoryName, suggestCategory } from './category';

// covers SVC-RULES-06
describe('R11: sugestão de categoria pelo primeiro gênero conhecido', () => {
  it('R11: o primeiro gênero conhecido na ordem do IGDB é o sugerido', () => {
    expect(suggestCategory([999, 12, 31])).toBe('rpg');
    expect(suggestCategory([31, 12])).toBe('adventure');
  });

  it('R11: sem nenhum gênero conhecido (ou sem gêneros) não sugere nada', () => {
    expect(suggestCategory([999])).toBeNull();
    expect(suggestCategory([])).toBeNull();
  });
});

// covers SVC-RULES-07
describe('R12: categoria nova', () => {
  const existing = [{ id: 'cat-1', name: 'Roguelike' }];

  it('R12: aceita um nome novo, aparado', () => {
    expect(checkNewCategoryName('  Metroidvania  ', existing)).toEqual({
      ok: true,
      value: 'Metroidvania',
    });
  });

  it('R12: aceita o limite de 40 caracteres e recusa 41 com category-name-too-long', () => {
    expect(checkNewCategoryName('x'.repeat(40), existing).ok).toBe(true);
    expect(checkNewCategoryName('x'.repeat(41), existing)).toMatchObject({
      ok: false,
      reason: 'category-name-too-long',
    });
  });

  it('R12: nome vazio ou só espaços é recusado com category-name-empty', () => {
    expect(checkNewCategoryName('   ', existing)).toMatchObject({
      ok: false,
      reason: 'category-name-empty',
    });
  });

  it('R12: nome de gênero traduzido, sem acento ou maiúsculas, é recusado apontando o gênero', () => {
    expect(checkNewCategoryName('aventura', existing)).toEqual({
      ok: false,
      reason: 'category-exists',
      existing: { kind: 'genre', key: 'adventure' },
    });
  });

  it('R12: nome de categoria da conta, ignorando acento, maiúsculas e espaços repetidos, é recusado apontando a categoria', () => {
    expect(checkNewCategoryName('ROGUELÍKE', existing)).toEqual({
      ok: false,
      reason: 'category-exists',
      existing: { kind: 'account', id: 'cat-1' },
    });
    expect(checkNewCategoryName('  Rogue like ', existing).ok).toBe(true);
  });
});
