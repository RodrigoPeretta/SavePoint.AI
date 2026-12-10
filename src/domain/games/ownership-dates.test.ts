import { describe, expect, it } from 'vitest';
import { makeGame } from '../../../tests/factories/game';
import { changeOwnership } from './ownership';

const TODAY = '2026-12-10';

/**
 * R23 (review R-CODE-02): the typed purchase date and "Sai do catálogo em" are
 * checked as real `YYYY-MM-DD` dates by the domain, refused with
 * `date-invalid`, instead of being compared as text or sent to the database.
 */
describe('R23: datas de compra e de saída do catálogo são datas reais', () => {
  const game = makeGame({ ownership: 'NAO_TENHO' });

  for (const purchasedOn of ['2026-02-30', '2026-13-01', '10/12/2026', '0']) {
    it(`R23: data da compra ${purchasedOn} é date-invalid`, () => {
      expect(
        changeOwnership(game, { ownership: 'COMPRADO', purchasedOn }, TODAY),
      ).toEqual({ ok: false, reason: 'date-invalid' });
    });
  }

  for (const endsOn of ['2027-02-29', '2027-1-10', 'amanhã']) {
    it(`R23: saída do catálogo ${endsOn} é date-invalid`, () => {
      expect(
        changeOwnership(
          game,
          { ownership: 'ASSINATURA', service: 'GAME_PASS', endsOn },
          TODAY,
        ),
      ).toEqual({ ok: false, reason: 'date-invalid' });
    });
  }

  it('R23: datas reais continuam aceitas (29/02 em ano bissexto)', () => {
    expect(
      changeOwnership(
        game,
        { ownership: 'COMPRADO', purchasedOn: '2024-02-29' },
        TODAY,
      ).ok,
    ).toBe(true);
    expect(
      changeOwnership(
        game,
        { ownership: 'ASSINATURA', service: 'GAME_PASS', endsOn: '2028-02-29' },
        TODAY,
      ).ok,
    ).toBe(true);
  });
});
