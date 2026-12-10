import { describe, expect, it } from 'vitest';
import { GENRE_CATALOG, genreKeysFromIgdb } from './genres';

const SPEC_TABLE: readonly [string, number, string][] = [
  ['point-and-click', 2, 'Point-and-click'],
  ['fighting', 4, 'Luta'],
  ['shooter', 5, 'Tiro'],
  ['music', 7, 'Música'],
  ['platform', 8, 'Plataforma'],
  ['puzzle', 9, 'Quebra-cabeça'],
  ['racing', 10, 'Corrida'],
  ['rts', 11, 'Estratégia em tempo real'],
  ['rpg', 12, 'RPG'],
  ['simulator', 13, 'Simulação'],
  ['sport', 14, 'Esporte'],
  ['strategy', 15, 'Estratégia'],
  ['turn-based-strategy', 16, 'Estratégia por turnos'],
  ['tactical', 24, 'Tático'],
  ['hack-and-slash', 25, 'Hack and slash'],
  ['quiz', 26, 'Quiz'],
  ['pinball', 30, 'Pinball'],
  ['adventure', 31, 'Aventura'],
  ['indie', 32, 'Indie'],
  ['arcade', 33, 'Arcade'],
  ['visual-novel', 34, 'Visual novel'],
  ['card-board', 35, 'Cartas e tabuleiro'],
  ['moba', 36, 'MOBA'],
];

// covers SVC-PLAT-06 (genre catalog, spec 4.1)
describe('catálogo de gêneros traduzidos', () => {
  it('tem os 23 gêneros da spec 4.1, com chave, id do IGDB e nome pt-BR', () => {
    const actual = GENRE_CATALOG.map(
      (genre) => [genre.key, genre.igdbId, genre.name] as const,
    );

    expect(actual).toHaveLength(23);
    expect(actual).toEqual(
      expect.arrayContaining(SPEC_TABLE.map((row) => row)),
    );
  });

  it('chaves, ids e nomes são únicos', () => {
    expect(new Set(GENRE_CATALOG.map((g) => g.key)).size).toBe(23);
    expect(new Set(GENRE_CATALOG.map((g) => g.igdbId)).size).toBe(23);
    expect(new Set(GENRE_CATALOG.map((g) => g.name)).size).toBe(23);
  });

  it('genreKeysFromIgdb mantém a ordem do IGDB e ignora ids desconhecidos', () => {
    expect(genreKeysFromIgdb([31, 999, 12])).toEqual(['adventure', 'rpg']);
    expect(genreKeysFromIgdb([999])).toEqual([]);
    expect(genreKeysFromIgdb([])).toEqual([]);
  });
});
