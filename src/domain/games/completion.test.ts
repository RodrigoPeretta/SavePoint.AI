import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localToday } from '../dates';
import { availableActions } from './backlog';
import {
  canUndoCompletion,
  defaultCompletionMonth,
  validateCompletion,
} from './completion';

/**
 * Convention: the input is `{ month, rating, comment }` with `month` as
 * `YYYY-MM` (or `null` = not chosen), `rating` a number or `null` and
 * `comment` the typed text; the value is `{ month: 'YYYY-MM-01', rating,
 * comment }` with `comment` `null` when blank.
 */

beforeEach(() => {
  vi.stubEnv('TZ', 'America/Sao_Paulo');
  vi.useFakeTimers({ toFake: ['Date'] });
  // 23:30 of 30/11 in São Paulo is already 2026-12-01 in UTC.
  vi.setSystemTime(new Date('2026-11-30T23:30:00-03:00'));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

function validate(
  input: Partial<Parameters<typeof validateCompletion>[0]> = {},
): ReturnType<typeof validateCompletion> {
  return validateCompletion(
    { month: null, rating: null, comment: '', ...input },
    localToday(),
  );
}

// covers SVC-DONE-01 (R20)
describe('R20: validação do Zerei', () => {
  it('R20: sem mês escolhido o padrão é o mês local, não o de UTC', () => {
    expect(defaultCompletionMonth(localToday())).toBe('2026-11-01');
    expect(validate()).toEqual({
      ok: true,
      value: { month: '2026-11-01', rating: null, comment: null },
    });
  });

  it('R20: o mês atual é aceito; o futuro no fuso do aparelho e os fora da faixa não', () => {
    expect(validate({ month: '2026-11' }).ok).toBe(true);
    expect(validate({ month: '1970-01' }).ok).toBe(true);
    for (const month of ['2026-12', '2027-01', '1969-12']) {
      expect(validate({ month }), month).toEqual({
        ok: false,
        reason: 'month-out-of-range',
      });
    }
  });

  it('R20: nota inteira de 0 a 10 é aceita, e 11, -1 e 7.5 são rating-invalid', () => {
    for (const rating of [0, 10, 7]) {
      expect(validate({ rating }).ok, String(rating)).toBe(true);
    }
    for (const rating of [11, -1, 7.5]) {
      expect(validate({ rating }), String(rating)).toEqual({
        ok: false,
        reason: 'rating-invalid',
      });
    }
  });

  it('R20: comentário de 140 caracteres é aceito e o de 141 é comment-too-long', () => {
    expect(validate({ comment: 'a'.repeat(140) })).toEqual({
      ok: true,
      value: {
        month: '2026-11-01',
        rating: null,
        comment: 'a'.repeat(140),
      },
    });
    expect(validate({ comment: 'a'.repeat(141) })).toEqual({
      ok: false,
      reason: 'comment-too-long',
    });
  });

  it('R20: comentário só com espaços vira sem comentário e o texto é aparado', () => {
    const blank = validate({ comment: '   ' });
    const trimmed = validate({ comment: '  Ótimo  ' });

    expect(blank.ok && blank.value.comment).toBeNull();
    expect(trimmed.ok && trimmed.value.comment).toBe('Ótimo');
  });
});

// covers SVC-DONE-02 (R20)
describe('R20: Zerei vale fora do backlog', () => {
  it('R20: Zerei é oferecido fora do backlog, Na fila, Jogando e Abandonado, e não em Zerado', () => {
    for (const status of [null, 'NA_FILA', 'JOGANDO', 'ABANDONADO'] as const) {
      expect(availableActions(status), String(status)).toContain('complete');
    }
    expect(availableActions('ZERADO')).not.toContain('complete');
  });
});

// covers SVC-DONE-03 (R21)
describe('R21: Desfazer só em Zerado', () => {
  it('R21: só o status Zerado oferece Desfazer Zerei', () => {
    expect(canUndoCompletion('ZERADO')).toBe(true);
    for (const status of [null, 'NA_FILA', 'JOGANDO', 'ABANDONADO'] as const) {
      expect(canUndoCompletion(status), String(status)).toBe(false);
    }
  });

  it('R21: o jogo Zerado tem Desfazer entre as ações e os outros não', () => {
    expect(availableActions('ZERADO')).toContain('undo-completion');
    expect(availableActions('JOGANDO')).not.toContain('undo-completion');
  });
});
