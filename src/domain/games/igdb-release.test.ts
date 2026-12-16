import { describe, expect, it } from 'vitest';
import type { Release } from './release';
import { pickRelease, releasesByOrigin } from './igdb-release';

/**
 * Convention (spec 4.1): `pickRelease(entries)` receives the registers of ONE
 * platform as `{ release, region, status }` (`region` and `status` are the
 * names IGDB gave, or `null`) and returns `{ release, origin } | null`.
 */

const day = (date: string): Release => ({ precision: 'day', date });
const year = (value: number): Release => ({
  precision: 'year',
  date: `${String(value)}-01-01`,
});
const TBD: Release = { precision: 'tbd', date: null };

interface Entry {
  release: Release;
  region: string | null;
  status: string | null;
}

function entry(
  release: Release,
  region: string | null,
  status: string | null = null,
): Entry {
  return { release, region, status };
}

const ORDER = [
  ['Brazil', 'brazil'],
  ['Worldwide', 'worldwide'],
  ['North America', 'north_america'],
  ['Europe', 'europe'],
  ['Australia', 'australia'],
  ['New Zealand', 'new_zealand'],
  ['Japan', 'japan'],
  ['Asia', 'asia'],
  ['Korea', 'korea'],
  ['China', 'china'],
  [null, 'unspecified'],
] as const;

// covers SVC-REGION-01 (R27)
describe('R27: a data sai da primeira região da ordem fixa', () => {
  it('R27: a ordem é Brasil, mundial, América do Norte, Europa, Austrália, Nova Zelândia, Japão, Ásia, Coreia, China, sem região', () => {
    // Japan has the earliest date: the order, not the date, decides.
    const remaining: Entry[] = ORDER.map(([region], index) =>
      entry(
        day(
          region === 'Japan'
            ? '2025-01-01'
            : `2027-${String(index + 1).padStart(2, '0')}-15`,
        ),
        region,
      ),
    );
    const winners: string[] = [];

    while (remaining.length > 0) {
      const picked = pickRelease(remaining);
      const winner = ORDER.find(([, key]) => key === picked?.origin);
      expect(winner).toBeDefined();
      winners.push(picked?.origin ?? '');
      const at = remaining.findIndex((item) => item.region === winner?.[0]);
      remaining.splice(at, 1);
    }

    expect(winners).toEqual(ORDER.map(([, key]) => key));
    expect(pickRelease(remaining)).toBeNull();
  });

  it('R27: devolve a data da região vencedora e a origem', () => {
    const picked = pickRelease([
      entry(day('2027-02-01'), 'Japan'),
      entry(day('2027-03-15'), 'Brazil'),
      entry(day('2027-05-20'), 'Worldwide'),
    ]);

    expect(picked).toEqual({ release: day('2027-03-15'), origin: 'brazil' });
  });

  it('R27: região vaga do Brasil ("2027") vence a data exata mundial', () => {
    const picked = pickRelease([
      entry(day('2027-03-15'), 'Worldwide'),
      entry(year(2027), 'Brazil'),
    ]);

    expect(picked).toEqual({ release: year(2027), origin: 'brazil' });
  });

  it('R27: TBD do Brasil com data mundial, mesmo vaga ("2027"), vale a mundial', () => {
    const picked = pickRelease([
      entry(TBD, 'Brazil'),
      entry(year(2027), 'Worldwide'),
    ]);

    expect(picked).toEqual({ release: year(2027), origin: 'worldwide' });
  });

  it('R27: TBD do Brasil com data só no Japão vale a do Japão', () => {
    const picked = pickRelease([
      entry(TBD, 'Brazil'),
      entry(day('2027-04-01'), 'Japan'),
    ]);

    expect(picked).toEqual({ release: day('2027-04-01'), origin: 'japan' });
  });

  it('R27: TBD em todas as regiões com registro é TBD, com a origem da primeira delas na ordem', () => {
    const picked = pickRelease([
      entry(TBD, 'Japan'),
      entry(TBD, 'Europe'),
      entry(TBD, 'China'),
    ]);

    expect(picked).toEqual({ release: TBD, origin: 'europe' });
  });

  it('R27: um registro só em TBD é TBD com a região dele', () => {
    expect(pickRelease([entry(TBD, 'Worldwide')])).toEqual({
      release: TBD,
      origin: 'worldwide',
    });
  });

  it('R27: nome de região desconhecido ou ausente vale como sem região', () => {
    expect(pickRelease([entry(day('2027-03-15'), 'Atlantis')])).toEqual({
      release: day('2027-03-15'),
      origin: 'unspecified',
    });
    expect(pickRelease([entry(day('2027-03-15'), null)])?.origin).toBe(
      'unspecified',
    );
    // unknown region ranks last, after China
    expect(
      pickRelease([
        entry(day('2027-01-01'), 'Atlantis'),
        entry(day('2027-06-01'), 'China'),
      ])?.origin,
    ).toBe('china');
  });

  it('R27: sem nenhum registro legível não há data', () => {
    expect(pickRelease([])).toBeNull();
  });

  it('R27 (atualizar/TD-02): região comparada sem maiúsculas, espaços, hífens nem sublinhados', () => {
    for (const name of [
      'north_america',
      'North America',
      'NORTH-AMERICA',
      ' north america ',
    ]) {
      expect(pickRelease([entry(day('2027-03-15'), name)])?.origin, name).toBe(
        'north_america',
      );
    }
    expect(pickRelease([entry(day('2027-03-15'), 'new zealand')])?.origin).toBe(
      'new_zealand',
    );
  });
});

// covers SVC-REGION-02 (R27)
describe('R27: desempate dentro da região', () => {
  it('R27: lançamento completo "2027" vence acesso antecipado 15/03/2026', () => {
    const picked = pickRelease([
      entry(day('2026-03-15'), 'Worldwide', 'Early Access'),
      entry(year(2027), 'Worldwide', 'Full Release'),
    ]);

    expect(picked).toEqual({ release: year(2027), origin: 'worldwide' });
  });

  it('R27: registro sem situação informada vale como completo', () => {
    const picked = pickRelease([
      entry(day('2026-03-15'), 'Worldwide', 'Early Access'),
      entry(year(2027), 'Worldwide', null),
    ]);

    expect(picked?.release).toEqual(year(2027));
    expect(picked?.origin).toBe('worldwide');
  });

  it('R27: entre completos, a data mais precisa vence a vaga mesmo sendo mais tarde', () => {
    const picked = pickRelease([
      entry(year(2027), 'Brazil'),
      entry(day('2027-05-20'), 'Brazil'),
    ]);

    expect(picked?.release).toEqual(day('2027-05-20'));
  });

  it('R27: a precisão vem em dia, mês, trimestre, ano', () => {
    const month: Release = { precision: 'month', date: '2027-09-01' };
    const quarter: Release = { precision: 'quarter', date: '2027-01-01' };
    const entries = [
      entry(year(2027), 'Brazil'),
      entry(quarter, 'Brazil'),
      entry(month, 'Brazil'),
    ];

    expect(pickRelease(entries)?.release).toEqual(month);
    expect(pickRelease(entries.slice(0, 2))?.release).toEqual(quarter);
  });

  it('R27: entre dois dias exatos, o mais cedo', () => {
    const picked = pickRelease([
      entry(day('2027-06-10'), 'Brazil'),
      entry(day('2027-05-20'), 'Brazil'),
    ]);

    expect(picked?.release).toEqual(day('2027-05-20'));
  });

  it('R27: registros cancelados ("Cancelled", "Canceled") e "Offline" são ignorados', () => {
    for (const status of ['Cancelled', 'Canceled', 'Offline']) {
      const picked = pickRelease([
        entry(day('2027-01-01'), 'Brazil', status),
        entry(day('2027-06-10'), 'Europe'),
      ]);
      expect(picked, status).toEqual({
        release: day('2027-06-10'),
        origin: 'europe',
      });
    }
  });

  it('R27: só registros cancelados ou offline não deixam data', () => {
    expect(
      pickRelease([
        entry(day('2027-01-01'), 'Brazil', 'Cancelled'),
        entry(day('2027-02-01'), 'Europe', 'Offline'),
      ]),
    ).toBeNull();
  });

  it('R27: "Early-Access", "early access" e "Early Access" são tratados igual, com origem ":early"', () => {
    for (const status of ['Early-Access', 'early access', 'Early Access']) {
      expect(
        pickRelease([entry(day('2027-03-15'), 'Worldwide', status)]),
        status,
      ).toEqual({ release: day('2027-03-15'), origin: 'worldwide:early' });
    }
  });

  it('R27: alfa e beta também levam ":early"', () => {
    expect(
      pickRelease([entry(day('2027-03-15'), 'Brazil', 'Alpha')])?.origin,
    ).toBe('brazil:early');
    expect(
      pickRelease([entry(day('2027-03-15'), 'Brazil', 'Beta')])?.origin,
    ).toBe('brazil:early');
  });

  it('R27: acesso antecipado só vale quando não há lançamento completo na mesma região', () => {
    const picked = pickRelease([
      entry(day('2027-03-15'), 'Europe', 'Early Access'),
    ]);

    expect(picked).toEqual({
      release: day('2027-03-15'),
      origin: 'europe:early',
    });
  });

  it('R27: a região vem antes da situação: acesso antecipado do Brasil vence o lançamento completo mundial', () => {
    const picked = pickRelease([
      entry(day('2027-05-20'), 'Worldwide', 'Full Release'),
      entry(day('2027-03-15'), 'Brazil', 'Early Access'),
    ]);

    expect(picked).toEqual({
      release: day('2027-03-15'),
      origin: 'brazil:early',
    });
  });

  it('R27: situação "Full release" e a desconhecida valem como completo (sem ":early")', () => {
    expect(
      pickRelease([entry(day('2027-03-15'), 'Brazil', 'Full release')])?.origin,
    ).toBe('brazil');
    expect(
      pickRelease([entry(day('2027-03-15'), 'Brazil', 'Whatever')])?.origin,
    ).toBe('brazil');
  });
});

// covers SVC-REGION-04 (R27, R28)
describe('R28: releasesByOrigin, a data de cada origem', () => {
  it('R28: cada região tem a sua data, e a TBD continua TBD mesmo com data em outra', () => {
    expect(
      releasesByOrigin([
        entry(TBD, 'Brazil'),
        entry(day('2027-05-20'), 'Worldwide'),
        entry(year(2028), null),
      ]),
    ).toEqual({
      brazil: TBD,
      worldwide: day('2027-05-20'),
      unspecified: year(2028),
    });
  });

  it('R28: acesso antecipado e lançamento completo da mesma região são origens separadas', () => {
    expect(
      releasesByOrigin([
        entry(day('2027-03-15'), 'Worldwide', 'Early Access'),
        entry(day('2027-10-01'), 'Worldwide', 'Full Release'),
      ]),
    ).toEqual({
      'worldwide:early': day('2027-03-15'),
      worldwide: day('2027-10-01'),
    });
  });

  it('R27: vários registros na mesma origem: a data mais precisa, depois a mais cedo; TBD só sem data', () => {
    expect(
      releasesByOrigin([
        entry(TBD, 'Brazil'),
        entry(year(2027), 'Brazil'),
        entry(day('2027-11-20'), 'Brazil'),
        entry(day('2027-10-05'), 'Brazil'),
        entry(TBD, 'Europe', 'Beta'),
        entry(year(2027), 'Europe', 'Alpha'),
      ]),
    ).toEqual({ brazil: day('2027-10-05'), 'europe:early': year(2027) });
  });

  it('R27: cancelados e de encerramento não são origem; sem registro não há nenhuma', () => {
    expect(
      releasesByOrigin([
        entry(day('2027-03-15'), 'Brazil', 'Cancelled'),
        entry(day('2027-03-15'), 'Europe', 'Offline'),
      ]),
    ).toEqual({});
    expect(releasesByOrigin([])).toEqual({});
  });
});
