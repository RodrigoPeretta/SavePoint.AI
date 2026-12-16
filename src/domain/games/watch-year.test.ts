import { describe, expect, it } from 'vitest';
import { makeGame } from '../../../tests/factories/game';
import type { Release } from './release';
import { watchYearAfterRelease } from './watch-year';

/**
 * Convention (spec 4.1): `watchYearAfterRelease(game, nextRelease, today)`
 * returns the list year the game has after its release becomes `nextRelease`
 * (a number; the stored `watchYear` when nothing changes).
 */

const TODAY = '2026-12-16';

const day = (date: string): Release => ({ precision: 'day', date });
const month = (date: string): Release => ({ precision: 'month', date });
const year = (date: string): Release => ({ precision: 'year', date });
const TBD: Release = { precision: 'tbd', date: null };

function watching(
  release: Release,
  watchYear: number,
): ReturnType<typeof makeGame> {
  return makeGame({ ownership: 'DE_OLHO', watchYear, release });
}

// covers SVC-YEAR-01 (R30)
describe('R30: a lista De olho segue a data', () => {
  it('R30: lista 2027, 15/10/2027 → 10/02/2028 vai para a lista de 2028', () => {
    const game = watching(day('2027-10-15'), 2027);

    expect(watchYearAfterRelease(game, day('2028-02-10'), TODAY)).toBe(2028);
  });

  it('R30: lista 2028, "2028" → 20/11/2027 vai para a lista de 2027 (antecipado)', () => {
    const game = watching(year('2028-01-01'), 2028);

    expect(watchYearAfterRelease(game, day('2027-11-20'), TODAY)).toBe(2027);
  });

  it('R30: lista 2027, TBD → mar/2028 vai para 2028', () => {
    const game = watching(TBD, 2027);

    expect(watchYearAfterRelease(game, month('2028-03-01'), TODAY)).toBe(2028);
  });

  it('R30: lista 2027, 15/10/2027 → TBD vai para o ano seguinte ao da lista, 2028', () => {
    const game = watching(day('2027-10-15'), 2027);

    expect(watchYearAfterRelease(game, TBD, TODAY)).toBe(2028);
  });

  it('R30: lista 2028, 15/03/2027 → TBD vai para 2029: conta o ano da lista, não o do lançamento antigo', () => {
    const game = watching(day('2027-03-15'), 2028);

    expect(watchYearAfterRelease(game, TBD, TODAY)).toBe(2029);
  });
});

// covers SVC-YEAR-02 (R30)
describe('R30: quando a lista não muda', () => {
  it('R30: jogo de 2027 posto à mão na lista de 2028 continua em 2028 ao mudar dentro de 2027', () => {
    const game = watching(day('2027-03-15'), 2028);

    expect(watchYearAfterRelease(game, day('2027-05-20'), TODAY)).toBe(2028);
  });

  it('R30: sem mudança de lançamento a lista fica como está', () => {
    const game = watching(day('2027-03-15'), 2027);

    expect(watchYearAfterRelease(game, day('2027-03-15'), TODAY)).toBe(2027);
  });

  it('R30: ano novo antes de 2000 ou depois de 2036 não muda a lista; 2000 e 2036 mudam', () => {
    const game = watching(day('2027-03-15'), 2027);

    expect(watchYearAfterRelease(game, day('1999-12-31'), TODAY)).toBe(2027);
    expect(watchYearAfterRelease(game, day('2037-01-01'), TODAY)).toBe(2027);
    expect(watchYearAfterRelease(game, day('2000-01-01'), TODAY)).toBe(2000);
    expect(watchYearAfterRelease(game, day('2036-12-31'), TODAY)).toBe(2036);
  });

  it('R30: lista 2036 que vira TBD continua em 2036, porque 2037 passa do limite', () => {
    const game = watching(day('2036-03-15'), 2036);

    expect(watchYearAfterRelease(game, TBD, TODAY)).toBe(2036);
  });

  it('R30: jogo Comprado com ano da lista guardado não muda o ano', () => {
    const game = makeGame({
      ownership: 'COMPRADO',
      watchYear: 2027,
      release: day('2027-03-15'),
    });

    expect(watchYearAfterRelease(game, day('2028-05-20'), TODAY)).toBe(2027);
  });

  it('R30: outras posses sem ano da lista também não ganham um', () => {
    const game = makeGame({
      ownership: 'NAO_TENHO',
      watchYear: null,
      release: day('2027-03-15'),
    });

    expect(watchYearAfterRelease(game, day('2028-05-20'), TODAY)).toBeNull();
  });
});
