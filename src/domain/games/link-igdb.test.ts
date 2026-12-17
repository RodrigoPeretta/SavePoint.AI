import { describe, expect, it } from 'vitest';
import type { GameSearchResult } from '../../../shared/games-search';
import { makeGame } from '../../../tests/factories/game';
import { linkToIgdb } from './link-igdb';

const RESULT: GameSearchResult = {
  igdbId: 1234,
  title: 'The Legend of Zelda',
  year: 2027,
  coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/c.jpg',
  platforms: ['switch'],
  genres: ['adventure'],
  releases: {
    switch: { precision: 'day', date: '2027-03-15', origin: 'worldwide' },
  },
};

/** The game after the patch is applied (the patch may omit unchanged fields). */
function linked(
  game: ReturnType<typeof makeGame>,
  result: Parameters<typeof linkToIgdb>[1],
  platform: Parameters<typeof linkToIgdb>[2],
): ReturnType<typeof makeGame> {
  const outcome = linkToIgdb(game, result, platform);
  if (!outcome.ok) throw new Error(`refused: ${outcome.reason}`);
  return { ...game, ...outcome.value };
}

// covers SVC-LINK-01 (R18)
describe('R18: ligar ao IGDB mantém o preenchido, com cadeado, e completa o vazio', () => {
  it('R18: lançamento TBD e capa vazia vêm do IGDB, a categoria preenchida fica com cadeado e o título fica', () => {
    const game = makeGame({
      title: 'Meu Zelda',
      platform: 'switch',
      categoryGenre: 'rpg',
    });

    const after = linked(game, RESULT, 'switch');

    expect(after.igdbId).toBe(1234);
    expect(after.title).toBe('Meu Zelda');
    expect(after.coverUrl).toBe(RESULT.coverUrl);
    expect(after.release).toEqual({ precision: 'day', date: '2027-03-15' });
    expect(after.categoryGenre).toBe('rpg');
    expect(after.lockedFields).toEqual(['category']);
  });

  it('R18: lançamento, capa e categoria preenchidos continuam e ficam com cadeado, nessa ordem', () => {
    const game = makeGame({
      platform: 'switch',
      release: { precision: 'month', date: '2027-05-01' },
      coverUrl: 'https://x/m.png',
      categoryGenre: 'rpg',
    });

    const after = linked(game, RESULT, 'switch');

    expect(after.igdbId).toBe(1234);
    expect(after.coverUrl).toBe('https://x/m.png');
    expect(after.release).toEqual({ precision: 'month', date: '2027-05-01' });
    expect(after.categoryGenre).toBe('rpg');
    expect(after.lockedFields).toEqual(['release', 'cover', 'category']);
  });

  it('R18: Steam Deck usa o lançamento do PC e esse lançamento vindo do IGDB não tem cadeado', () => {
    const game = makeGame({ platform: 'steam-deck', categoryGenre: 'rpg' });
    const result: GameSearchResult = {
      ...RESULT,
      platforms: ['pc'],
      releases: {
        pc: { precision: 'quarter', date: '2026-07-01', origin: 'worldwide' },
      },
    };

    const after = linked(game, result, 'steam-deck');

    expect(after.release).toEqual({ precision: 'quarter', date: '2026-07-01' });
    expect(after.lockedFields).not.toContain('release');
  });

  it('R18: sem lançamento do IGDB na plataforma o jogo continua TBD', () => {
    const game = makeGame({ platform: 'ps5', categoryGenre: 'rpg' });

    const after = linked(game, RESULT, 'ps5');

    expect(after.release).toEqual({ precision: 'tbd', date: null });
    expect(after.lockedFields).not.toContain('release');
  });

  it('R18: categoria vazia recebe a sugestão do IGDB, sem cadeado', () => {
    const game = makeGame({
      platform: 'switch',
      categoryGenre: null,
      accountCategoryId: null,
    });

    const after = linked(game, RESULT, 'switch');

    expect(after.categoryGenre).toBe('adventure');
    expect(after.lockedFields).not.toContain('category');
  });
});

// covers SVC-LINK-02 (R18)
describe('R18: jogo já ligado é recusado', () => {
  it('R18: jogo com igdb_id 99 recusa ligar a outro resultado com already-linked', () => {
    const game = makeGame({ igdbId: 99 });

    const outcome = linkToIgdb(game, RESULT, 'switch');

    expect(outcome).toEqual({ ok: false, reason: 'already-linked' });
  });
});

// covers SVC-EDIT-04 (R18, F06)
describe('R18: ligar ao IGDB não mexe em nota e tempo', () => {
  it('R18: nota, tempo e os cadeados deles não mudam', () => {
    const game = makeGame({
      platform: 'switch',
      categoryGenre: 'rpg',
      criticScore: 70,
      criticScoreOrigin: null,
      playtimeMain: 5,
      playtimeMainExtra: 8,
      playtimeOrigin: null,
      lockedFields: ['score', 'playtime'],
    });

    const after = linked(game, RESULT, 'switch');

    expect(after.criticScore).toBe(70);
    expect(after.criticScoreOrigin).toBeNull();
    expect(after.playtimeMain).toBe(5);
    expect(after.playtimeMainExtra).toBe(8);
    expect(after.playtimeOrigin).toBeNull();
    expect(after.lockedFields).toEqual(['category', 'score', 'playtime']);
  });

  it('R18: jogo sem nota e sem tempo não ganha esses cadeados', () => {
    const game = makeGame({ platform: 'switch', categoryGenre: 'rpg' });

    const after = linked(game, RESULT, 'switch');

    expect(after.criticScore).toBeNull();
    expect(after.playtimeMain).toBeNull();
    expect(after.lockedFields).not.toContain('score');
    expect(after.lockedFields).not.toContain('playtime');
  });
});
