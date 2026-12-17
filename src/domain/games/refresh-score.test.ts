import { describe, expect, it } from 'vitest';
import { makeGame } from '../../../tests/factories/game';
import {
  DOWN,
  NONE,
  SKIPPED,
  metacriticOk,
  sources,
  type SourcesInput,
} from '../../../tests/support/refresh-sources';
import { applyRefresh } from './refresh';

/**
 * The score of the Atualizar (R35, R26, R25), proved through `applyRefresh`.
 * Conventions (F06 spec 4.1, 4.2): the patch writes `criticScore`,
 * `criticScoreOrigin` (`'platform'` or `'overall'`) and `metacriticSlug`; a
 * score that changed is the change `{ kind: 'score', from, to, ... }`.
 * `requested` defaults to the identification the game already has.
 */

const TODAY = '2026-12-16';

type Game = ReturnType<typeof makeGame>;

function run(
  game: Game,
  input: SourcesInput,
): { after: Game; result: ReturnType<typeof applyRefresh> } {
  const result = applyRefresh(game, sources(input), TODAY, {
    metacriticSlug: game.metacriticSlug,
    hltbId: game.hltbId,
  });
  return { after: { ...game, ...result.patch }, result };
}

const ps5 = (extra: Partial<Game> = {}): Game =>
  makeGame({ platform: 'ps5', igdbId: 1001, ...extra });

const scoreChanges = (
  result: ReturnType<typeof applyRefresh>,
): readonly object[] =>
  result.changes.filter((change) => change.kind === 'score');

// covers SVC-SCORE-01 (R35)
describe('R35: nota da plataforma, nota geral e a troca entre elas', () => {
  it('R35: com nota no PS5, grava a nota da plataforma e guarda o endereço da página', () => {
    const { after, result } = run(ps5(), {
      metacritic: metacriticOk(82, { ps5: 85, switch: 70 }),
    });

    expect(after.criticScore).toBe(85);
    expect(after.criticScoreOrigin).toBe('platform');
    expect(after.metacriticSlug).toBe('hades');
    expect(scoreChanges(result)).toEqual([
      expect.objectContaining({ kind: 'score', from: null, to: 85 }),
    ]);
  });

  it('R35: sem nota no PS5, grava a nota geral', () => {
    const { after, result } = run(ps5(), {
      metacritic: metacriticOk(82, { switch: 70 }),
    });

    expect(after.criticScore).toBe(82);
    expect(after.criticScoreOrigin).toBe('overall');
    expect(scoreChanges(result)).toEqual([
      expect.objectContaining({ kind: 'score', from: null, to: 82 }),
    ]);
  });

  it('R35: jogo com nota geral 82 e página com 85 no PS5 passa a 85, da plataforma', () => {
    const { after, result } = run(
      ps5({
        criticScore: 82,
        criticScoreOrigin: 'overall',
        metacriticSlug: 'hades',
      }),
      { metacritic: metacriticOk(82, { ps5: 85 }) },
    );

    expect(after.criticScore).toBe(85);
    expect(after.criticScoreOrigin).toBe('platform');
    expect(scoreChanges(result)).toEqual([
      expect.objectContaining({ kind: 'score', from: 82, to: 85 }),
    ]);
  });

  it('R35: o mesmo número que passa de geral a da plataforma troca a origem e não aparece nas mudanças', () => {
    const { after, result } = run(
      ps5({
        criticScore: 82,
        criticScoreOrigin: 'overall',
        metacriticSlug: 'hades',
      }),
      { metacritic: metacriticOk(82, { ps5: 82 }) },
    );

    expect(after.criticScore).toBe(82);
    expect(after.criticScoreOrigin).toBe('platform');
    expect(scoreChanges(result)).toEqual([]);
  });

  it('R35: jogo no Steam Deck usa a nota do PC', () => {
    const { after } = run(makeGame({ platform: 'steam-deck', igdbId: 1001 }), {
      metacritic: metacriticOk(82, { pc: 90, switch: 70 }),
    });

    expect(after.criticScore).toBe(90);
    expect(after.criticScoreOrigin).toBe('platform');
  });

  it('R35: a nota que o jogo tem no momento de gravar é a da plataforma dele', () => {
    const { after } = run(ps5(), {
      metacritic: metacriticOk(82, { ps5: 91, switch: 70, pc: 60 }),
    });

    expect(after.criticScore).toBe(91);
  });

  it('R35: nota da plataforma igual à guardada não aparece nas mudanças; outra aparece', () => {
    const stored = ps5({
      criticScore: 90,
      criticScoreOrigin: 'platform',
      metacriticSlug: 'hades',
    });

    const same = run(stored, { metacritic: metacriticOk(null, { ps5: 90 }) });
    const other = run(stored, { metacritic: metacriticOk(null, { ps5: 91 }) });

    expect(scoreChanges(same.result)).toEqual([]);
    expect(scoreChanges(other.result)).toEqual([
      expect.objectContaining({ kind: 'score', from: 90, to: 91 }),
    ]);
  });
});

// covers SVC-SCORE-02 (R26, R35)
describe('R26: nota guardada que a fonte não tem mais', () => {
  const stored = ps5({
    criticScore: 85,
    criticScoreOrigin: 'platform',
    metacriticSlug: 'hades',
  });

  it('R35: a nota geral não substitui a nota da plataforma já guardada', () => {
    const { after, result } = run(stored, {
      metacritic: metacriticOk(82, {}),
    });

    expect(after.criticScore).toBe(85);
    expect(after.criticScoreOrigin).toBe('platform');
    expect(scoreChanges(result)).toEqual([]);
  });

  it('R26: página sem nota nenhuma não apaga a nota guardada', () => {
    const { after, result } = run(stored, {
      metacritic: metacriticOk(null, {}),
    });

    expect(after.criticScore).toBe(85);
    expect(after.criticScoreOrigin).toBe('platform');
    expect(scoreChanges(result)).toEqual([]);
  });

  it.each([
    ['none', NONE],
    ['skipped', SKIPPED],
    ['em falha', DOWN],
  ])('R26: Metacritic %s deixa a nota como estava', (_label, source) => {
    const { after } = run(stored, { metacritic: source });

    expect(after.criticScore).toBe(85);
    expect(after.criticScoreOrigin).toBe('platform');
  });

  it('R35: nota digitada e destravada vira a nota geral quando a página só tem a geral', () => {
    const typed = ps5({ criticScore: 88, criticScoreOrigin: null });

    const { after, result } = run(typed, { metacritic: metacriticOk(82, {}) });

    expect(after.criticScore).toBe(82);
    expect(after.criticScoreOrigin).toBe('overall');
    expect(scoreChanges(result)).toEqual([
      expect.objectContaining({ kind: 'score', from: 88, to: 82 }),
    ]);
  });

  it('R35: nota digitada e destravada vira a da plataforma quando a página a tem', () => {
    const typed = ps5({ criticScore: 88, criticScoreOrigin: null });

    const { after } = run(typed, {
      metacritic: metacriticOk(82, { ps5: 90 }),
    });

    expect(after.criticScore).toBe(90);
    expect(after.criticScoreOrigin).toBe('platform');
  });

  it('R26: nota digitada e destravada continua quando a página não tem nota nenhuma', () => {
    const typed = ps5({ criticScore: 88, criticScoreOrigin: null });

    const { after, result } = run(typed, {
      metacritic: metacriticOk(null, {}),
    });

    expect(after.criticScore).toBe(88);
    expect(after.criticScoreOrigin).toBeNull();
    expect(scoreChanges(result)).toEqual([]);
  });
});
