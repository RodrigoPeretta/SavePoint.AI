import { describe, expect, it } from 'vitest';
import { makeGame } from '../../../tests/factories/game';
import { changeOwnership } from './ownership';

/**
 * Convention: the input is `{ ownership, watchYear?, purchasedOn?, service?,
 * serviceName?, endsOn? }` (names as `NewGameInput` of F03); the value is the
 * fields to write, merged over the game here (so it may omit unchanged ones).
 */

const TODAY = '2026-12-10';

function changed(
  game: ReturnType<typeof makeGame>,
  input: Parameters<typeof changeOwnership>[1],
): ReturnType<typeof makeGame> {
  const outcome = changeOwnership(game, input, TODAY);
  if (!outcome.ok) throw new Error(`refused: ${outcome.reason}`);
  return { ...game, ...outcome.value };
}

// covers SVC-OWN-01 (R23)
describe('R23: Comprado planejado quando vinha de De olho; data até hoje', () => {
  it('R23: De olho para Comprado sem data fica planejado, com a data de hoje e o ano da lista guardado', () => {
    const game = makeGame({ ownership: 'DE_OLHO', watchYear: 2027 });

    const after = changed(game, { ownership: 'COMPRADO' });

    expect(after.ownership).toBe('COMPRADO');
    expect(after.purchasePlanned).toBe(true);
    expect(after.purchasedOn).toBe('2026-12-10');
    expect(after.watchYear).toBe(2027);
  });

  it('R23: Não tenho para Comprado não é planejado e usa a data escolhida', () => {
    const game = makeGame({ ownership: 'NAO_TENHO' });

    const after = changed(game, {
      ownership: 'COMPRADO',
      purchasedOn: '2026-12-01',
    });

    expect(after.purchasePlanned).toBe(false);
    expect(after.purchasedOn).toBe('2026-12-01');
  });

  it('R23: Comprado para Comprado mantém o planejado e troca a data', () => {
    const game = makeGame({
      ownership: 'COMPRADO',
      purchasePlanned: true,
      purchasedOn: '2026-11-01',
    });

    const after = changed(game, {
      ownership: 'COMPRADO',
      purchasedOn: '2026-11-20',
    });

    expect(after.purchasePlanned).toBe(true);
    expect(after.purchasedOn).toBe('2026-11-20');
  });

  it('R23: a data de hoje é aceita e a de amanhã é purchase-date-future', () => {
    const game = makeGame({ ownership: 'NAO_TENHO' });

    expect(
      changeOwnership(
        game,
        { ownership: 'COMPRADO', purchasedOn: '2026-12-10' },
        TODAY,
      ).ok,
    ).toBe(true);
    expect(
      changeOwnership(
        game,
        { ownership: 'COMPRADO', purchasedOn: '2026-12-11' },
        TODAY,
      ),
    ).toEqual({ ok: false, reason: 'purchase-date-future' });
  });
});

// covers SVC-OWN-02 (R23, R9, R7)
describe('R23: Assinatura, De olho e Não tenho', () => {
  const bought = makeGame({
    ownership: 'COMPRADO',
    purchasePlanned: false,
    purchasedOn: '2026-12-01',
    backlogStatus: 'NA_FILA',
    release: { precision: 'year', date: '2028-01-01' },
  });

  it('R9: Assinatura sem serviço é service-required e Outro sem nome é service-name-required', () => {
    expect(changeOwnership(bought, { ownership: 'ASSINATURA' }, TODAY)).toEqual(
      { ok: false, reason: 'service-required' },
    );
    expect(
      changeOwnership(
        bought,
        { ownership: 'ASSINATURA', service: 'OUTRO' },
        TODAY,
      ),
    ).toEqual({ ok: false, reason: 'service-name-required' });
  });

  it('R23: Assinatura PS Plus guarda a saída do catálogo e tira os campos de compra', () => {
    const after = changed(bought, {
      ownership: 'ASSINATURA',
      service: 'PS_PLUS',
      endsOn: '2027-01-31',
    });

    expect(after.ownership).toBe('ASSINATURA');
    expect(after.subscriptionService).toBe('PS_PLUS');
    expect(after.subscriptionEndsOn).toBe('2027-01-31');
    expect(after.purchasedOn).toBeNull();
    expect(after.purchasePlanned).toBeNull();
  });

  it('R7: De olho com ano fora da faixa é watch-year-out-of-range; o limite é o ano atual + 10', () => {
    expect(
      changeOwnership(bought, { ownership: 'DE_OLHO', watchYear: 2037 }, TODAY),
    ).toEqual({ ok: false, reason: 'watch-year-out-of-range' });
    expect(
      changeOwnership(bought, { ownership: 'DE_OLHO', watchYear: 2036 }, TODAY)
        .ok,
    ).toBe(true);
    expect(
      changeOwnership(bought, { ownership: 'DE_OLHO', watchYear: 1999 }, TODAY),
    ).toEqual({ ok: false, reason: 'watch-year-out-of-range' });
  });

  it('R23: De olho sem ano e sem ano guardado usa o ano do lançamento', () => {
    const after = changed(bought, { ownership: 'DE_OLHO' });

    expect(after.ownership).toBe('DE_OLHO');
    expect(after.watchYear).toBe(2028);
  });

  it('R23: De olho sem ano usa o ano guardado antes do ano do lançamento', () => {
    const after = changed(
      { ...bought, watchYear: 2030 },
      { ownership: 'DE_OLHO' },
    );

    expect(after.watchYear).toBe(2030);
  });

  it('R23: Não tenho não deixa campo de compra nem de assinatura', () => {
    const subscribed = makeGame({
      ownership: 'ASSINATURA',
      subscriptionService: 'GAME_PASS',
      subscriptionEndsOn: '2027-01-31',
    });

    const after = changed(subscribed, { ownership: 'NAO_TENHO' });

    expect(after.ownership).toBe('NAO_TENHO');
    expect(after.subscriptionService).toBeNull();
    expect(after.subscriptionServiceName).toBeNull();
    expect(after.subscriptionEndsOn).toBeNull();
    expect(after.purchasedOn).toBeNull();
    expect(after.purchasePlanned).toBeNull();
  });

  it('R23: o backlog não muda em nenhuma mudança de posse', () => {
    for (const input of [
      { ownership: 'ASSINATURA', service: 'PS_PLUS' },
      { ownership: 'DE_OLHO', watchYear: 2028 },
      { ownership: 'NAO_TENHO' },
    ] as const) {
      expect(changed(bought, input).backlogStatus, input.ownership).toBe(
        'NA_FILA',
      );
    }
  });
});
