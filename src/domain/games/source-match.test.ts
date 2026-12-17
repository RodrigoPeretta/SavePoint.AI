import { describe, expect, it } from 'vitest';
import { metacriticSlug, pickByNameAndYear, sameName } from './source-match';

/**
 * Conventions (spec 4.1): `sameName(a, b)` compares two names without case,
 * accents, spaces or punctuation (R37); `pickByNameAndYear(name, years,
 * candidates)` takes the IGDB name, the IGDB release years and candidates
 * shaped `{ name, year, ... }` (`year` `null` when the site has none) and
 * returns the accepted candidate itself, or `null`; `metacriticSlug(name)`
 * returns the page address of the name, or `null` when it has no latin letter
 * or digit.
 */

interface Candidate {
  id: number;
  name: string;
  year: number | null;
}

const candidate = (
  id: number,
  name: string,
  year: number | null,
): Candidate => ({ id, name, year });

// covers SVC-MATCH-01 (R37)
describe('R37: comparação de nome', () => {
  it.each([
    ['Ghost of Yōtei', 'Ghost of Yotei'],
    ['Advance Wars 1+2: Re-Boot Camp', 'Advance Wars 1 + 2 Re-Boot Camp'],
    ['HADES', 'hades'],
    ["Death Stranding: Director's Cut", 'Death Stranding Directors Cut'],
    ['  God   of  War ', 'God of War'],
  ])('R37: "%s" casa com "%s"', (a, b) => {
    expect(sameName(a, b)).toBe(true);
    expect(sameName(b, a)).toBe(true);
  });

  it.each([
    ['God of War', 'God of War III'],
    ['Hades', 'Hades II'],
    ['Resident Evil 4', 'Resident Evil 5'],
    ['Zelda', ''],
  ])('R37: "%s" não casa com "%s"', (a, b) => {
    expect(sameName(a, b)).toBe(false);
  });
});

describe('R37: escolha por nome e ano', () => {
  it('R37: diferença de 1 ano é aceita e de 2 é recusada, para cima e para baixo', () => {
    const pick = (year: number): Candidate | null =>
      pickByNameAndYear('Hades', [2020], [candidate(1, 'Hades', year)]);

    expect(pick(2020)?.id).toBe(1);
    expect(pick(2021)?.id).toBe(1);
    expect(pick(2019)?.id).toBe(1);
    expect(pick(2022)).toBeNull();
    expect(pick(2018)).toBeNull();
  });

  it('R37: vale a diferença para qualquer ano de lançamento do jogo (acesso antecipado em 2018, completo em 2020)', () => {
    const found = pickByNameAndYear(
      'Hades',
      [2018, 2020],
      [candidate(1, 'Hades', 2020)],
    );

    expect(found?.id).toBe(1);
  });

  it('R37: "God of War" de 2018 fica com o de 2018, não o de 2005', () => {
    const found = pickByNameAndYear(
      'God of War',
      [2018],
      [candidate(1, 'God of War', 2005), candidate(2, 'God of War', 2018)],
    );

    expect(found?.id).toBe(2);
  });

  it('R37: entre vários, fica o de ano mais próximo', () => {
    const found = pickByNameAndYear(
      'Hades',
      [2020],
      [candidate(1, 'Hades', 2021), candidate(2, 'Hades', 2020)],
    );

    expect(found?.id).toBe(2);
  });

  it('R37: dois candidatos à mesma distância não ligam nenhum', () => {
    const found = pickByNameAndYear(
      'Hades',
      [2020],
      [candidate(1, 'Hades', 2019), candidate(2, 'Hades', 2021)],
    );

    expect(found).toBeNull();
  });

  it('R37: o empate só vale entre candidatos do mesmo nome; outro nome à mesma distância não atrapalha', () => {
    const found = pickByNameAndYear(
      'Hades',
      [2020],
      [candidate(1, 'Hades II', 2021), candidate(2, 'Hades', 2019)],
    );

    expect(found?.id).toBe(2);
  });

  it('R37: o nome tem de ser o mesmo, e "God of War III" não serve para "God of War"', () => {
    const found = pickByNameAndYear(
      'God of War',
      [2010],
      [candidate(1, 'God of War III', 2010)],
    );

    expect(found).toBeNull();
  });

  it('R37: sem ano em um dos lados não liga nenhum', () => {
    expect(
      pickByNameAndYear('Hades', [2020], [candidate(1, 'Hades', null)]),
    ).toBeNull();
    expect(
      pickByNameAndYear('Hades', [], [candidate(1, 'Hades', 2020)]),
    ).toBeNull();
    expect(pickByNameAndYear('Hades', [2020], [])).toBeNull();
  });
});

// covers SVC-MATCH-02 (R37)
describe('R37: endereço do Metacritic a partir do nome', () => {
  it.each([
    ['Advance Wars 1+2: Re-Boot Camp', 'advance-wars-1-plus-2-re-boot-camp'],
    ["Death Stranding: Director's Cut", 'death-stranding-directors-cut'],
    ['Pokémon Legends: Z-A', 'pokemon-legends-z-a'],
    [
      'The Legend of Zelda: Tears of the Kingdom',
      'the-legend-of-zelda-tears-of-the-kingdom',
    ],
    ['Hades', 'hades'],
  ])('R37: "%s" vira "%s"', (name, slug) => {
    expect(metacriticSlug(name)).toBe(slug);
  });

  it.each(['ゲーム', '日本語のゲーム', '???', ''])(
    'R37: "%s", sem letra nem número latino, não gera endereço',
    (name) => {
      expect(metacriticSlug(name)).toBeNull();
    },
  );
});
