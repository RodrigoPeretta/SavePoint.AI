import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeGame } from '../../../tests/factories/game';
import {
  delayCount,
  isDelay,
  isReleased,
  lastPossibleDay,
  releaseBadge,
  sameOrigin,
} from './delay';
import type { Release } from './release';

/**
 * Conventions (spec 4.1): `isDelay(previous, next, recordedOn)` is R14 on two
 * releases, without looking at the origin (R28 is `sameOrigin`, applied by
 * whoever writes). `delayCount(history)` reads `{ release, recordedAt,
 * countsAsDelay }` oldest first: the first entry is the registration and never
 * counts; every other one counts when its own mark is `true` AND R14 says so
 * for the entry before it (recorded on the device's date of `recordedAt`).
 * `releaseBadge(game, today)` is `null`, `{ kind: 'delayed', count }` or
 * `{ kind: 'released' }`.
 */

beforeEach(() => {
  vi.stubEnv('TZ', 'America/Sao_Paulo');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const day = (date: string): Release => ({ precision: 'day', date });
const month = (date: string): Release => ({ precision: 'month', date });
const quarter = (date: string): Release => ({ precision: 'quarter', date });
const year = (date: string): Release => ({ precision: 'year', date });
const TBD: Release = { precision: 'tbd', date: null };

const RECORDED = '2026-01-10';

// covers SVC-DELAY-01 (R14)
describe('R14: lastPossibleDay', () => {
  it('R14: dia vale ele mesmo; mês, trimestre e ano valem o último dia; TBD não tem dia', () => {
    expect(lastPossibleDay(day('2026-03-15'))).toBe('2026-03-15');
    expect(lastPossibleDay(month('2026-03-01'))).toBe('2026-03-31');
    expect(lastPossibleDay(month('2026-02-01'))).toBe('2026-02-28');
    expect(lastPossibleDay(month('2028-02-01'))).toBe('2028-02-29');
    expect(lastPossibleDay(quarter('2026-07-01'))).toBe('2026-09-30');
    expect(lastPossibleDay(quarter('2026-01-01'))).toBe('2026-03-31');
    expect(lastPossibleDay(year('2026-01-01'))).toBe('2026-12-31');
    expect(lastPossibleDay(TBD)).toBeNull();
  });
});

describe('R14: o que conta como adiamento', () => {
  it.each([
    ['15/03/2026 → 20/05/2026', day('2026-03-15'), day('2026-05-20')],
    ['15/03/2026 → 16/03/2026', day('2026-03-15'), day('2026-03-16')],
    ['15/03/2026 → "2026"', day('2026-03-15'), year('2026-01-01')],
    ['mar/2026 → "T1 2026"', month('2026-03-01'), quarter('2026-01-01')],
    ['"2026" → TBD', year('2026-01-01'), TBD],
    ['15/03/2026 → TBD', day('2026-03-15'), TBD],
  ] as const)('R14: conta: %s', (_label, previous, next) => {
    expect(isDelay(previous, next, RECORDED)).toBe(true);
  });

  it.each([
    ['"T3 2026" → 15/09/2026', quarter('2026-07-01'), day('2026-09-15')],
    ['"T3 2026" → 30/09/2026', quarter('2026-07-01'), day('2026-09-30')],
    ['"2026" → 31/12/2026', year('2026-01-01'), day('2026-12-31')],
    ['20/05/2026 → 15/03/2026', day('2026-05-20'), day('2026-03-15')],
    ['TBD → 20/05/2026', TBD, day('2026-05-20')],
    ['TBD → TBD', TBD, TBD],
    ['15/03/2026 → 15/03/2026', day('2026-03-15'), day('2026-03-15')],
  ] as const)('R14: não conta: %s', (_label, previous, next) => {
    expect(isDelay(previous, next, RECORDED)).toBe(false);
  });

  it('R14: 15/03/2019 → 20/05/2019 não conta, porque pela data nova o jogo já lançou', () => {
    expect(isDelay(day('2019-03-15'), day('2019-05-20'), RECORDED)).toBe(false);
  });

  it('R14: o limite é o dia do registro: a data nova no próprio dia já lançou, no dia seguinte não', () => {
    const previous = day('2026-01-05');

    expect(isDelay(previous, day('2026-01-10'), RECORDED)).toBe(false);
    expect(isDelay(previous, day('2026-01-11'), RECORDED)).toBe(true);
  });

  it('R14: a data nova vaga que já passou não conta; "2026" registrado em 2027 já lançou', () => {
    expect(isDelay(day('2026-03-15'), year('2026-01-01'), '2027-01-02')).toBe(
      false,
    );
  });
});

// covers SVC-DELAY-03 (R15)
describe('R15: quando está lançado', () => {
  const TODAY = '2026-09-30';

  it('R15: 30/09/2026 e "T3 2026" estão lançados em 30/09/2026', () => {
    expect(isReleased(day('2026-09-30'), TODAY)).toBe(true);
    expect(isReleased(quarter('2026-07-01'), TODAY)).toBe(true);
    expect(isReleased(day('2026-09-29'), TODAY)).toBe(true);
  });

  it('R15: 01/10/2026, "2026" e TBD não estão', () => {
    expect(isReleased(day('2026-10-01'), TODAY)).toBe(false);
    expect(isReleased(year('2026-01-01'), TODAY)).toBe(false);
    expect(isReleased(TBD, TODAY)).toBe(false);
  });

  it('R15: jogo com 2 adiamentos e lançado tem o selo "Lançado", não "Adiado"', () => {
    const game = makeGame({
      release: day('2026-09-30'),
      releaseHistory: [
        entry('a', day('2026-03-15'), '2026-01-10T15:00:00Z'),
        entry('b', day('2026-05-20'), '2026-02-10T15:00:00Z'),
        entry('c', day('2026-09-30'), '2026-03-10T15:00:00Z'),
      ],
    });

    expect(releaseBadge(game, TODAY)).toEqual({ kind: 'released' });
  });

  it('R15: jogo antes do lançamento sem adiamento não tem selo', () => {
    const game = makeGame({
      release: day('2026-10-01'),
      releaseHistory: [entry('a', day('2026-10-01'), '2026-01-10T15:00:00Z')],
    });

    expect(releaseBadge(game, TODAY)).toBeNull();
  });
});

// covers SVC-DELAY-02 (R14)
function entry(
  id: string,
  release: Release,
  recordedAt: string,
  countsAsDelay = true,
): {
  id: string;
  release: Release;
  recordedAt: string;
  countsAsDelay: boolean;
} {
  return { id, release, recordedAt, countsAsDelay };
}

describe('R14: contador e selo', () => {
  const HISTORY = [
    entry('1', day('2026-03-15'), '2026-01-10T15:00:00Z'),
    entry('2', day('2026-05-20'), '2026-01-20T15:00:00Z'),
    entry('3', day('2026-09-10'), '2026-02-01T15:00:00Z'),
    entry('4', day('2026-08-01'), '2026-02-10T15:00:00Z'),
  ];
  const TODAY = '2026-02-11';

  it('R14: depois da segunda data "Adiado (1×)"; depois da terceira "Adiado (2×)"', () => {
    expect(delayCount(HISTORY.slice(0, 1))).toBe(0);
    expect(delayCount(HISTORY.slice(0, 2))).toBe(1);
    expect(delayCount(HISTORY.slice(0, 3))).toBe(2);
    const second = makeGame({
      release: day('2026-05-20'),
      releaseHistory: HISTORY.slice(0, 2),
    });
    const third = makeGame({
      release: day('2026-09-10'),
      releaseHistory: HISTORY.slice(0, 3),
    });
    expect(releaseBadge(second, TODAY)).toEqual({ kind: 'delayed', count: 1 });
    expect(releaseBadge(third, TODAY)).toEqual({ kind: 'delayed', count: 2 });
  });

  it('R14: depois da antecipação para 01/08/2026 continua "Adiado (2×)"', () => {
    const game = makeGame({
      release: day('2026-08-01'),
      releaseHistory: HISTORY,
    });

    expect(delayCount(HISTORY)).toBe(2);
    expect(releaseBadge(game, TODAY)).toEqual({ kind: 'delayed', count: 2 });
  });

  it('R14: a entrada marcada como "não conta" (troca de origem, correção) fica fora da soma', () => {
    const history = [
      entry('1', day('2026-03-15'), '2026-01-10T15:00:00Z'),
      entry('2', day('2026-05-20'), '2026-01-20T15:00:00Z', false),
      entry('3', day('2026-09-10'), '2026-02-01T15:00:00Z'),
    ];

    expect(delayCount(history)).toBe(1);
  });

  it('R14: a entrada de registro (a primeira) nunca conta, mesmo com a marca padrão', () => {
    expect(delayCount([entry('1', TBD, '2026-01-10T15:00:00Z', true)])).toBe(0);
    expect(delayCount([])).toBe(0);
  });

  it('R14: o dia do registro é o do aparelho (23:30 em São Paulo já é o dia seguinte em UTC)', () => {
    // Recorded 2026-01-10 23:30 (-03:00) = 2026-01-11T02:30Z. By the device's
    // day (10/01) a new date of 11/01 has not launched yet, so it counts; by
    // the UTC day (11/01) it would have, and would not.
    const history = [
      entry('1', day('2026-01-05'), '2026-01-01T15:00:00Z'),
      entry('2', day('2026-01-11'), '2026-01-11T02:30:00Z'),
    ];

    expect(delayCount(history)).toBe(1);
  });

  it('R14: um histórico sem adiamento e ainda não lançado não tem selo', () => {
    const history = [
      entry('1', day('2026-05-20'), '2026-01-10T15:00:00Z'),
      entry('2', day('2026-03-15'), '2026-01-20T15:00:00Z'),
    ];
    const game = makeGame({
      release: day('2026-03-15'),
      releaseHistory: history,
    });

    expect(releaseBadge(game, TODAY)).toBeNull();
  });

  it('R14: jogo adiado cuja data nova é TBD continua "Adiado (n×)" (nunca lança)', () => {
    const history = [
      entry('1', day('2026-05-20'), '2026-01-10T15:00:00Z'),
      entry('2', TBD, '2026-01-20T15:00:00Z'),
    ];
    const game = makeGame({ release: TBD, releaseHistory: history });

    expect(releaseBadge(game, TODAY)).toEqual({ kind: 'delayed', count: 1 });
  });
});

// covers SVC-REGION-03 (R28)
describe('R28: sameOrigin', () => {
  it('R28: mundial → mundial conta; data digitada à mão (origem nula) → IGDB conta', () => {
    expect(sameOrigin('worldwide', 'worldwide')).toBe(true);
    expect(sameOrigin(null, 'worldwide')).toBe(true);
    expect(sameOrigin(null, 'brazil:early')).toBe(true);
  });

  it('R28: de mundial para Brasil, de outra região e de acesso antecipado para completo não contam', () => {
    expect(sameOrigin('worldwide', 'brazil')).toBe(false);
    expect(sameOrigin('europe', 'japan')).toBe(false);
    expect(sameOrigin('brazil:early', 'brazil')).toBe(false);
    expect(sameOrigin('brazil', 'brazil:early')).toBe(false);
  });

  it('R28: de origem não registrada ("unknown") para qualquer região não conta', () => {
    expect(sameOrigin('unknown', 'worldwide')).toBe(false);
    expect(sameOrigin('unknown', 'brazil')).toBe(false);
  });
});
