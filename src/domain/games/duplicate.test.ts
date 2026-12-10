import { describe, expect, it } from 'vitest';
import { findDuplicate, normalizeTitle } from './duplicate';

const G1 = {
  id: 'g1',
  title: 'The Legend of Zelda',
  platform: 'switch',
  igdbId: 1001,
};
const G2 = {
  id: 'g2',
  title: 'Pokémon  Legends',
  platform: '3ds',
  igdbId: null,
};
const GAMES = [G1, G2];

function found(candidate: {
  igdbId: number | null;
  title: string;
  platform: string;
}): string | null {
  return findDuplicate(candidate as never, GAMES as never)?.id ?? null;
}

describe('normalizeTitle', () => {
  it('ignora maiúsculas, acentos e espaços repetidos ou nas pontas, mas a pontuação conta', () => {
    expect(normalizeTitle('  Pokémon   LEGENDS ')).toBe('pokemon legends');
    expect(normalizeTitle('Pokemon Legends!')).not.toBe(
      normalizeTitle('Pokemon Legends'),
    );
  });
});

// covers SVC-RULES-08
describe('R16: duplicata por id do IGDB e por título normalizado', () => {
  it('R16: mesmo id do IGDB na mesma plataforma é duplicata', () => {
    expect(found({ igdbId: 1001, title: 'Qualquer', platform: 'switch' })).toBe(
      'g1',
    );
  });

  it('R16: mesmo id em outra plataforma não é duplicata', () => {
    expect(
      found({ igdbId: 1001, title: 'Qualquer', platform: 'ps5' }),
    ).toBeNull();
  });

  it('R16: id diferente com o mesmo título de um jogo que tem id não é duplicata', () => {
    expect(
      found({ igdbId: 2002, title: 'The Legend of Zelda', platform: 'switch' }),
    ).toBeNull();
  });

  it('R16: sem id, o título normalizado na mesma plataforma acha o jogo sem IGDB', () => {
    expect(
      found({ igdbId: null, title: ' pokemon legends ', platform: '3ds' }),
    ).toBe('g2');
  });

  it('R16: sem id, o título normalizado também acha um jogo que tem id', () => {
    expect(
      found({ igdbId: null, title: 'the legend of zelda', platform: 'switch' }),
    ).toBe('g1');
  });

  it('R16: sem id, a pontuação diferente ou outra plataforma não é duplicata', () => {
    expect(
      found({ igdbId: null, title: 'Pokemon Legends!', platform: '3ds' }),
    ).toBeNull();
    expect(
      found({ igdbId: null, title: 'pokemon legends', platform: 'switch' }),
    ).toBeNull();
  });

  it('R16: jogo do IGDB com o título normalizado de um cadastro manual na mesma plataforma é duplicata', () => {
    expect(
      found({ igdbId: 3003, title: 'POKEMON LEGENDS', platform: '3ds' }),
    ).toBe('g2');
  });

  it('R16: o mesmo caso em outra plataforma não é duplicata', () => {
    expect(
      found({ igdbId: 3003, title: 'Pokemon Legends', platform: 'switch' }),
    ).toBeNull();
  });
});
