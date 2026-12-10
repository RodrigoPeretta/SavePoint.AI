import { describe, expect, it } from 'vitest';
import { makeGame } from '../../../tests/factories/game';
import { applyBacklogAction } from './backlog';

/**
 * R20, R21 (detalhe-jogo/TD-03): Zerei and Desfazer Zerei are written only by
 * the database functions `complete_game` and `undo_completion`, so the domain
 * patch does not offer them (review R-CODE-01: the rule lived in TS and SQL).
 * The `@ts-expect-error` lines fail `tsc` if the patch accepts them again.
 */
describe('R20, R21: Zerei e Desfazer Zerei não têm patch no domínio', () => {
  const NOW = '2026-12-11T02:30:00.000Z';
  const TODAY = '2026-12-10';

  it('R20: complete não é ação de patch', () => {
    const game = makeGame({ backlogStatus: 'JOGANDO' });

    expect(() =>
      // @ts-expect-error Zerei goes through complete_game (TD-03).
      applyBacklogAction(game, 'complete', NOW, TODAY),
    ).toThrow('complete');
  });

  it('R21: undo-completion não é ação de patch', () => {
    const game = makeGame({
      backlogStatus: 'ZERADO',
      preCompletionStatus: 'NA_FILA',
    });

    expect(() =>
      // @ts-expect-error Desfazer Zerei goes through undo_completion (TD-03).
      applyBacklogAction(game, 'undo-completion', NOW, TODAY),
    ).toThrow('undo-completion');
  });
});
