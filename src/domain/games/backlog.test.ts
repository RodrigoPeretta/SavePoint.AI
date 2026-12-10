import { describe, expect, it } from 'vitest';
import { makeGame } from '../../../tests/factories/game';
import {
  applyBacklogAction,
  availableActions,
  validateAbandon,
  type BacklogAction,
} from './backlog';

/**
 * Convention of these tests (the spec leaves the literals open): the actions
 * are `queue` (Pôr na fila), `start` (Começar a jogar), `complete` (Zerei),
 * `abandon` (Abandonei), `remove` (Tirar do backlog), `replay` (Jogar de novo)
 * and `undo-completion` (Desfazer Zerei). `applyBacklogAction` returns the
 * fields to write (merged over the game here, so it may omit unchanged ones),
 * with `now` an ISO instant in UTC and `today` the local `YYYY-MM-DD`.
 */

// covers SVC-BACK-01 (R19, spec 4.4)
describe('R19: ações oferecidas por status', () => {
  const table: [
    string,
    Parameters<typeof availableActions>[0],
    BacklogAction[],
  ][] = [
    ['fora do backlog', null, ['queue', 'start', 'complete']],
    ['Na fila', 'NA_FILA', ['start', 'complete', 'abandon', 'remove']],
    ['Jogando', 'JOGANDO', ['complete', 'abandon', 'remove']],
    ['Zerado', 'ZERADO', ['replay', 'undo-completion']],
    ['Abandonado', 'ABANDONADO', ['queue', 'start', 'complete', 'remove']],
  ];

  for (const [label, status, actions] of table) {
    it(`R19: ${label} oferece exatamente a tabela, nessa ordem`, () => {
      expect(availableActions(status)).toEqual(actions);
    });
  }

  it('R19: Zerado não oferece Tirar do backlog, Abandonei nem Começar a jogar', () => {
    const actions = availableActions('ZERADO');

    expect(actions).not.toContain('remove');
    expect(actions).not.toContain('abandon');
    expect(actions).not.toContain('start');
  });
});

// covers SVC-BACK-02 (R19)
describe('R19: efeitos de Pôr na fila, Começar, Jogar de novo e Tirar', () => {
  // 2026-12-10T23:30 in America/Sao_Paulo is already 2026-12-11 in UTC.
  const NOW = '2026-12-11T02:30:00.000Z';
  const TODAY = '2026-12-10';

  it('R19: Pôr na fila grava Na fila com o instante em UTC', () => {
    const game = makeGame({ backlogStatus: null });

    const after = { ...game, ...applyBacklogAction(game, 'queue', NOW, TODAY) };

    expect(after.backlogStatus).toBe('NA_FILA');
    expect(new Date(after.backlogAddedAt ?? '').toISOString()).toBe(NOW);
  });

  it('R19: Começar a jogar grava Jogando e a data local de início, não a de UTC', () => {
    const game = makeGame({
      backlogStatus: 'NA_FILA',
      backlogAddedAt: '2026-12-01T10:00:00.000Z',
    });

    const after = { ...game, ...applyBacklogAction(game, 'start', NOW, TODAY) };

    expect(after.backlogStatus).toBe('JOGANDO');
    expect(after.startedOn).toBe('2026-12-10');
    expect(after.backlogAddedAt).toBe('2026-12-01T10:00:00.000Z');
  });

  it('R19: Jogar de novo volta a Jogando, limpa o status anterior e mantém as zeradas', () => {
    const completions = [
      {
        id: 'c1',
        completedMonth: '2026-11-01',
        rating: 8,
        comment: null,
        createdAt: '2026-11-20T12:00:00.000Z',
      },
    ];
    const game = makeGame({
      backlogStatus: 'ZERADO',
      preCompletionStatus: 'NA_FILA',
      completions,
    });

    const after = {
      ...game,
      ...applyBacklogAction(game, 'replay', NOW, TODAY),
    };

    expect(after.backlogStatus).toBe('JOGANDO');
    expect(after.startedOn).toBe('2026-12-10');
    expect(after.preCompletionStatus).toBeNull();
    expect(after.completions).toEqual(completions);
  });

  it('R19: Tirar do backlog zera a entrada na fila e o mês do abandono e mantém a data de início', () => {
    const game = makeGame({
      backlogStatus: 'ABANDONADO',
      backlogAddedAt: '2026-10-01T10:00:00.000Z',
      abandonedMonth: '2026-11-01',
      startedOn: '2026-10-05',
    });

    const after = {
      ...game,
      ...applyBacklogAction(game, 'remove', NOW, TODAY),
    };

    expect(after.backlogStatus).toBeNull();
    expect(after.backlogAddedAt).toBeNull();
    expect(after.abandonedMonth).toBeNull();
    expect(after.startedOn).toBe('2026-10-05');
  });

  it('R22: Pôr na fila e Começar a jogar tiram o mês do abandono', () => {
    const abandoned = makeGame({
      backlogStatus: 'ABANDONADO',
      abandonedMonth: '2026-11-01',
    });

    for (const action of ['queue', 'start'] as const) {
      const after = {
        ...abandoned,
        ...applyBacklogAction(abandoned, action, NOW, TODAY),
      };
      expect(after.abandonedMonth, action).toBeNull();
    }
  });

  it('R19: aplicar uma ação não muda o jogo recebido', () => {
    const game = makeGame({ backlogStatus: null });

    applyBacklogAction(game, 'queue', NOW, TODAY);

    expect(game.backlogStatus).toBeNull();
    expect(game.backlogAddedAt).toBeNull();
  });
});

// covers SVC-ABAN-01 (R22)
describe('R22: Abandonei grava o mês dentro da faixa', () => {
  const TODAY = '2026-12-10';

  it('R22: sem mês escolhido o padrão é o mês atual', () => {
    expect(validateAbandon(null, TODAY)).toEqual({
      ok: true,
      value: '2026-12-01',
    });
  });

  it('R22: o mês atual é aceito', () => {
    expect(validateAbandon('2026-12', TODAY)).toEqual({
      ok: true,
      value: '2026-12-01',
    });
  });

  it('R22: o primeiro mês aceito é jan/1970 e o limite de baixo vale', () => {
    expect(validateAbandon('1970-01', TODAY)).toEqual({
      ok: true,
      value: '1970-01-01',
    });
  });

  it('R22: mês futuro e mês antes de jan/1970 são recusados com month-out-of-range', () => {
    expect(validateAbandon('2027-01', TODAY)).toEqual({
      ok: false,
      reason: 'month-out-of-range',
    });
    expect(validateAbandon('1969-12', TODAY)).toEqual({
      ok: false,
      reason: 'month-out-of-range',
    });
  });
});
