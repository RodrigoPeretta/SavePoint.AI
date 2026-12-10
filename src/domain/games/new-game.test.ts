import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localToday } from '../dates';
import { buildNewGame, defaultWatchYear } from './new-game';
import type { Release } from './release';

/**
 * Convention of these tests (the developer follows it, or disputes it):
 * `today` is what `localToday()` returns ('YYYY-MM-DD' in the device time zone);
 * the input is camelCase; `destination` is 'watch' | 'owned' | 'subscription' |
 * 'backlog' (or null when nothing was chosen); the value is the camelCase image
 * of the `games` row (spec 4.3 "NewGame -> linha de games").
 */

function at(instant: string): void {
  vi.setSystemTime(new Date(instant));
}

beforeEach(() => {
  vi.stubEnv('TZ', 'America/Sao_Paulo');
  vi.useFakeTimers({ toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const TBD: Release = { precision: 'tbd', date: null };

function input(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    title: 'Z1',
    platform: 'switch',
    igdbId: 101,
    coverUrl: null,
    release: TBD,
    categoryGenre: 'adventure',
    accountCategoryId: null,
    destination: 'watch',
    ...overrides,
  };
}

function build(
  overrides: Record<string, unknown> = {},
): ReturnType<typeof buildNewGame> {
  return buildNewGame(input(overrides) as never, localToday() as never);
}

function valueOf(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  const result = build(overrides);
  if (!result.ok) throw new Error(`refused: ${result.reason}`);
  return result.value as unknown as Record<string, unknown>;
}

function reasonOf(overrides: Record<string, unknown> = {}): string {
  const result = build(overrides);
  if (result.ok) throw new Error('expected a refusal');
  return result.reason;
}

// covers SVC-RULES-01
describe('R7: De olho usa o ano do lançamento conhecido', () => {
  it('R7: o ano da lista é o do lançamento, em qualquer precisão (dia, mês, trimestre, ano)', () => {
    at('2026-12-10T12:00:00-03:00');
    const cases: [Release, number][] = [
      [{ precision: 'day', date: '2027-03-15' }, 2027],
      [{ precision: 'month', date: '2027-05-01' }, 2027],
      [{ precision: 'quarter', date: '2028-07-01' }, 2028],
      [{ precision: 'year', date: '2026-01-01' }, 2026],
    ];

    for (const [release, year] of cases) {
      const game = valueOf({ release });
      expect(game.ownership).toBe('DE_OLHO');
      expect(game.backlogStatus ?? null).toBeNull();
      expect(game.watchYear).toBe(year);
    }
  });

  it('R7: defaultWatchYear segue o mesmo critério', () => {
    at('2026-12-10T12:00:00-03:00');

    expect(
      defaultWatchYear(
        { precision: 'day', date: '2027-03-15' },
        localToday() as never,
      ),
    ).toBe(2027);
    expect(defaultWatchYear(TBD, localToday() as never)).toBe(2027);
  });
});

// covers SVC-RULES-02
describe('R7: De olho sem data e ano editável', () => {
  it('R7: sem data ou TBD o ano é o seguinte ao ano atual local, não ao de UTC', () => {
    at('2026-12-31T23:30:00-03:00');

    expect(valueOf({ release: TBD }).watchYear).toBe(2027);
    expect(defaultWatchYear(TBD, localToday() as never)).toBe(2027);
  });

  it('R7: aceita os limites 2000 e ano atual + 10, recusa 1999 e ano atual + 11', () => {
    at('2026-12-31T23:30:00-03:00');

    expect(valueOf({ release: TBD, watchYear: 2000 }).watchYear).toBe(2000);
    expect(valueOf({ release: TBD, watchYear: 2036 }).watchYear).toBe(2036);
    expect(reasonOf({ release: TBD, watchYear: 1999 })).toBe(
      'watch-year-out-of-range',
    );
    expect(reasonOf({ release: TBD, watchYear: 2037 })).toBe(
      'watch-year-out-of-range',
    );
  });
});

// covers SVC-RULES-03
describe('R8: Meus jogos', () => {
  it('R8: grava Comprado, compra não planejada e a data local de hoje, sem backlog nem ano da lista', () => {
    at('2026-12-10T23:30:00-03:00');

    const game = valueOf({ destination: 'owned' });

    expect(game.ownership).toBe('COMPRADO');
    expect(game.purchasePlanned).toBe(false);
    expect(game.purchasedOn).toBe('2026-12-10');
    expect(game.backlogStatus ?? null).toBeNull();
    expect(game.watchYear ?? null).toBeNull();
  });
});

// covers SVC-RULES-04
describe('R9: Assinatura exige serviço', () => {
  it('R9: sem serviço é recusado com service-required', () => {
    expect(reasonOf({ destination: 'subscription' })).toBe('service-required');
  });

  it('R9: Outro sem nome (vazio ou só espaços) ou com 41 caracteres é recusado com service-name-required', () => {
    expect(
      reasonOf({
        destination: 'subscription',
        service: 'OUTRO',
        serviceName: '   ',
      }),
    ).toBe('service-name-required');
    expect(
      reasonOf({
        destination: 'subscription',
        service: 'OUTRO',
        serviceName: 'x'.repeat(41),
      }),
    ).toBe('service-name-required');
  });

  it('R9: Outro com nome de 40 caracteres e com "Apple Arcade" é aceito, com o nome aparado', () => {
    const game = valueOf({
      destination: 'subscription',
      service: 'OUTRO',
      serviceName: '  Apple Arcade ',
    });
    expect(game.ownership).toBe('ASSINATURA');
    expect(game.subscriptionService).toBe('OUTRO');
    expect(game.subscriptionServiceName).toBe('Apple Arcade');

    const limit = valueOf({
      destination: 'subscription',
      service: 'OUTRO',
      serviceName: 'x'.repeat(40),
    });
    expect(limit.subscriptionServiceName).toBe('x'.repeat(40));
  });

  it('R9: Game Pass é aceito com posse Assinatura e fora do backlog', () => {
    const game = valueOf({ destination: 'subscription', service: 'GAME_PASS' });

    expect(game.ownership).toBe('ASSINATURA');
    expect(game.subscriptionService).toBe('GAME_PASS');
    expect(game.backlogStatus ?? null).toBeNull();
  });
});

// covers SVC-RULES-05
describe('R10: Backlog grava Na fila com a posse escolhida', () => {
  it('R10: sem escolher a posse grava Na fila + Comprado, compra não planejada em hoje', () => {
    at('2026-12-10T12:00:00-03:00');

    const game = valueOf({ destination: 'backlog' });

    expect(game.backlogStatus).toBe('NA_FILA');
    expect(game.ownership).toBe('COMPRADO');
    expect(game.purchasePlanned).toBe(false);
    expect(game.purchasedOn).toBe('2026-12-10');
  });

  it('R10: Não tenho grava Na fila + Não tenho, sem data de compra', () => {
    const game = valueOf({
      destination: 'backlog',
      backlogOwnership: 'NAO_TENHO',
    });

    expect(game.backlogStatus).toBe('NA_FILA');
    expect(game.ownership).toBe('NAO_TENHO');
    expect(game.purchasedOn ?? null).toBeNull();
  });

  it('R10: Assinatura sem serviço é recusada com service-required; com NSO grava Na fila + Assinatura', () => {
    expect(
      reasonOf({ destination: 'backlog', backlogOwnership: 'ASSINATURA' }),
    ).toBe('service-required');

    const game = valueOf({
      destination: 'backlog',
      backlogOwnership: 'ASSINATURA',
      service: 'NSO',
    });
    expect(game.backlogStatus).toBe('NA_FILA');
    expect(game.ownership).toBe('ASSINATURA');
    expect(game.subscriptionService).toBe('NSO');
  });
});

describe('campos obrigatórios do jogo novo (spec 4.3, razões de recusa)', () => {
  it('sem destino é recusado com destination-required', () => {
    expect(reasonOf({ destination: null })).toBe('destination-required');
  });

  it('sem título (ou só espaços) é recusado com title-required; com 201 caracteres com title-too-long', () => {
    expect(reasonOf({ title: '   ' })).toBe('title-required');
    expect(reasonOf({ title: 'x'.repeat(201) })).toBe('title-too-long');
    expect(valueOf({ title: 'x'.repeat(200) }).title).toBe('x'.repeat(200));
  });

  it('sem plataforma é recusado com platform-required', () => {
    expect(reasonOf({ platform: null })).toBe('platform-required');
  });

  it('sem categoria é recusado com category-required', () => {
    expect(reasonOf({ categoryGenre: null, accountCategoryId: null })).toBe(
      'category-required',
    );
  });

  it('sem lançamento é recusado com release-required e desalinhado com release-invalid', () => {
    expect(reasonOf({ release: null })).toBe('release-required');
    expect(
      reasonOf({ release: { precision: 'month', date: '2026-03-15' } }),
    ).toBe('release-invalid');
  });
});
