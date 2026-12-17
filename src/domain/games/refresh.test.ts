import { describe, expect, it } from 'vitest';
import { makeGame } from '../../../tests/factories/game';
import {
  DOWN,
  GONE,
  igdbOk,
  sources as sourcesOf,
} from '../../../tests/support/refresh-sources';
import type { Release } from './release';
import { applyRefresh } from './refresh';

/**
 * Conventions (spec 4.1, 4.4; F06 4.1): `applyRefresh(game, sources, today,
 * requested)` takes the `sources` of the `/api/game-data` response and the
 * identification the request carried, and returns `{ patch, changes, failures }`.
 * `patch` holds the camelCase fields to write (`release`, `releaseOrigin`,
 * `releaseCountsAsDelay`, `coverUrl`, `categoryGenre`, `accountCategoryId`,
 * `watchYear`, `refreshedAt`, `failedSources`); a field the patch leaves out
 * stays as it is, so the tests read `{ ...game, ...patch }`. `changes` is the
 * list the Detalhe and the summary show: `{ kind: 'release', from, to, delay }`,
 * `{ kind: 'watch-year', from, to }`, `{ kind: 'cover' }` and
 * `{ kind: 'category', from, to }` (genre keys).
 */

const TODAY = '2026-12-16';

/** F06 (S11): what the request carried; these F05 games have no identification. */
const NOT_SENT = { metacriticSlug: null, hltbId: null };

const day = (date: string): Release => ({ precision: 'day', date });
const TBD: Release = { precision: 'tbd', date: null };

interface IgdbRelease {
  precision: string;
  date: string | null;
  origin: string;
}

interface IgdbData {
  coverUrl: string | null;
  genres: string[];
  releases: Record<string, IgdbRelease>;
  /** The release of each origin, per platform (R28). */
  releasesByOrigin: Record<string, Record<string, Release>>;
}

type Sources = Parameters<typeof applyRefresh>[1];

function ok(data: Partial<IgdbData> = {}): Sources {
  return sourcesOf({ igdb: igdbOk(data) });
}

function failed(reason: 'source-down' | 'not-found' = 'source-down'): Sources {
  return sourcesOf({ igdb: reason === 'source-down' ? DOWN : GONE });
}

function igdbRelease(
  date: string | null,
  origin: string,
  precision = date === null ? 'tbd' : 'day',
): IgdbRelease {
  return { precision, date, origin };
}

function game(
  extra: Parameters<typeof makeGame>[0] = {},
): ReturnType<typeof makeGame> {
  return makeGame({
    platform: 'switch',
    igdbId: 1001,
    release: day('2027-05-20'),
    releaseOrigin: 'worldwide',
    coverUrl: 'https://images.igdb.com/old.jpg',
    categoryGenre: 'rpg',
    ...extra,
  });
}

/** The game after the patch is applied. */
function applied(
  before: ReturnType<typeof makeGame>,
  given: Sources,
): {
  after: ReturnType<typeof makeGame>;
  result: ReturnType<typeof applyRefresh>;
} {
  const result = applyRefresh(before, given, TODAY, NOT_SENT);
  return { after: { ...before, ...result.patch }, result };
}

function kinds(result: ReturnType<typeof applyRefresh>): string[] {
  return result.changes.map((change) => change.kind).toSorted();
}

const NEW_COVER = 'https://images.igdb.com/new.jpg';

// covers SVC-REFRESH-01
describe('applyRefresh: data, capa e categoria vindas do IGDB', () => {
  const sources = ok({
    coverUrl: NEW_COVER,
    genres: ['adventure', 'rpg'],
    releases: {
      ps5: igdbRelease('2027-03-15', 'worldwide'),
      switch: igdbRelease('2027-09-09', 'worldwide'),
    },
  });

  it('o lançamento é o da plataforma do jogo, com a origem; capa e categoria são as do IGDB (R11); as mudanças são exatamente essas três', () => {
    const before = game({ platform: 'ps5' });

    const { after, result } = applied(before, sources);

    expect(after.release).toEqual(day('2027-03-15'));
    expect(after.releaseOrigin).toBe('worldwide');
    expect(after.coverUrl).toBe(NEW_COVER);
    expect(after.categoryGenre).toBe('adventure');
    expect(after.accountCategoryId).toBeNull();
    expect(kinds(result)).toEqual(['category', 'cover', 'release']);
    expect(result.changes.find((c) => c.kind === 'release')).toMatchObject({
      from: day('2027-05-20'),
      to: day('2027-03-15'),
      delay: false,
    });
    expect(result.changes.find((c) => c.kind === 'category')).toMatchObject({
      from: 'rpg',
      to: 'adventure',
    });
  });

  it('aplicar de novo o mesmo resultado não lista nenhuma mudança', () => {
    const before = game({ platform: 'ps5' });
    const first = applied(before, sources);

    const second = applyRefresh(first.after, sources, TODAY, NOT_SENT);

    expect(second.changes).toEqual([]);
  });

  it('a categoria criada pela conta é trocada pela sugerida quando não há cadeado (R11)', () => {
    const before = game({
      categoryGenre: null,
      accountCategoryId: '99999999-9999-4999-8999-999999999999',
    });

    const { after } = applied(before, sources);

    expect(after.categoryGenre).toBe('adventure');
    expect(after.accountCategoryId).toBeNull();
  });

  it('o ano da lista De olho acompanha a data nova (R30) e entra nas mudanças', () => {
    const before = game({
      ownership: 'DE_OLHO',
      watchYear: 2027,
      release: day('2027-10-15'),
    });

    const { after, result } = applied(
      before,
      ok({ releases: { switch: igdbRelease('2028-02-10', 'worldwide') } }),
    );

    expect(after.watchYear).toBe(2028);
    expect(result.changes).toContainEqual(
      expect.objectContaining({ kind: 'watch-year', from: 2027, to: 2028 }),
    );
    expect(result.changes).toContainEqual(
      expect.objectContaining({ kind: 'release', delay: true }),
    );
  });
});

// covers SVC-REFRESH-02 (R25)
describe('R25: campo com cadeado não muda no Atualizar', () => {
  const sources = ok({
    coverUrl: NEW_COVER,
    genres: ['adventure'],
    releases: { switch: igdbRelease('2027-09-09', 'worldwide') },
  });

  it.each([
    ['release', ['category', 'cover']],
    ['cover', ['category', 'release']],
    ['category', ['cover', 'release']],
  ] as const)(
    'R25: com o cadeado em %s só esse campo fica igual e fora das mudanças',
    (locked, expectedKinds) => {
      const before = game({ lockedFields: [locked] });

      const { after, result } = applied(before, sources);

      expect(after.lockedFields).toEqual([locked]);
      expect(kinds(result)).toEqual(expectedKinds);
      if (locked === 'release') {
        expect(after.release).toEqual(day('2027-05-20'));
        expect(after.releaseOrigin).toBe('worldwide');
        expect(after.coverUrl).toBe(NEW_COVER);
      }
      if (locked === 'cover') {
        expect(after.coverUrl).toBe('https://images.igdb.com/old.jpg');
        expect(after.release).toEqual(day('2027-09-09'));
      }
      if (locked === 'category') {
        expect(after.categoryGenre).toBe('rpg');
        expect(after.release).toEqual(day('2027-09-09'));
      }
    },
  );

  it('R25: com os três travados nada muda e os cadeados continuam', () => {
    const before = game({ lockedFields: ['release', 'cover', 'category'] });

    const { after, result } = applied(before, sources);

    expect(result.changes).toEqual([]);
    expect(after.release).toEqual(before.release);
    expect(after.coverUrl).toBe(before.coverUrl);
    expect(after.categoryGenre).toBe(before.categoryGenre);
    expect(after.lockedFields).toEqual(['release', 'cover', 'category']);
  });

  it('R25: lançamento travado não muda o ano da lista De olho', () => {
    const before = game({
      ownership: 'DE_OLHO',
      watchYear: 2027,
      release: day('2027-10-15'),
      lockedFields: ['release'],
    });

    const { after, result } = applied(
      before,
      ok({ releases: { switch: igdbRelease('2028-02-10', 'worldwide') } }),
    );

    expect(after.watchYear).toBe(2027);
    expect(kinds(result)).toEqual([]);
  });
});

// covers SVC-REFRESH-03 (R26, R27, R28)
describe('R26: valor vazio não apaga; TBD explícito muda', () => {
  const before = game({
    release: day('2027-03-15'),
    releaseOrigin: 'brazil',
  });

  it('R26: sem registro para a plataforma, sem capa e sem gênero nada muda', () => {
    const { after, result } = applied(
      before,
      ok({
        coverUrl: null,
        genres: [],
        releases: { ps5: igdbRelease('2027-01-01', 'brazil') },
      }),
    );

    expect(result.changes).toEqual([]);
    expect(after.release).toEqual(day('2027-03-15'));
    expect(after.releaseOrigin).toBe('brazil');
    expect(after.coverUrl).toBe('https://images.igdb.com/old.jpg');
    expect(after.categoryGenre).toBe('rpg');
  });

  it('R26: TBD no Brasil e nenhuma data em outra região: a data vira TBD e conta como adiamento (R14)', () => {
    const { after, result } = applied(
      before,
      ok({ releases: { switch: igdbRelease(null, 'brazil') } }),
    );

    expect(after.release).toEqual(TBD);
    expect(after.releaseOrigin).toBe('brazil');
    expect(result.changes).toContainEqual(
      expect.objectContaining({ kind: 'release', to: TBD, delay: true }),
    );
    expect(result.patch.releaseCountsAsDelay).toBe(true);
  });

  it('R28: TBD só em outra região: a data vira TBD e não conta, porque a origem mudou', () => {
    const { after, result } = applied(
      before,
      ok({ releases: { switch: igdbRelease(null, 'worldwide') } }),
    );

    expect(after.release).toEqual(TBD);
    expect(after.releaseOrigin).toBe('worldwide');
    expect(result.changes).toContainEqual(
      expect.objectContaining({ kind: 'release', to: TBD, delay: false }),
    );
    expect(result.patch.releaseCountsAsDelay).toBe(false);
  });
});

// covers SVC-REGION-03 (R28)
describe('R28: troca de origem sem registro da origem anterior muda a data e não conta como adiamento', () => {
  const NEXT = day('2027-09-10');

  it.each([
    ['de mundial para Brasil', 'worldwide', 'brazil'],
    [
      'de acesso antecipado para completo na mesma região',
      'worldwide:early',
      'worldwide',
    ],
    [
      'de completo para acesso antecipado na mesma região',
      'europe',
      'europe:early',
    ],
    ['de origem não registrada para uma região', 'unknown', 'worldwide'],
  ])(
    'R28: %s: a data muda, entra no histórico e não conta',
    (_label, from, to) => {
      const before = game({ release: day('2027-03-15'), releaseOrigin: from });

      const { after, result } = applied(
        before,
        ok({ releases: { switch: igdbRelease('2027-09-10', to) } }),
      );

      expect(after.release).toEqual(NEXT);
      expect(after.releaseOrigin).toBe(to);
      expect(result.patch.releaseCountsAsDelay).toBe(false);
      expect(result.changes).toContainEqual(
        expect.objectContaining({ kind: 'release', delay: false }),
      );
    },
  );

  it.each([
    ['mundial → mundial', 'worldwide', 'worldwide'],
    ['data digitada à mão → IGDB', null, 'worldwide'],
    ['Brasil → Brasil', 'brazil', 'brazil'],
  ])('R28: %s: conta como adiamento', (_label, from, to) => {
    const before = game({ release: day('2027-03-15'), releaseOrigin: from });

    const { after, result } = applied(
      before,
      ok({ releases: { switch: igdbRelease('2027-09-10', to) } }),
    );

    expect(after.release).toEqual(NEXT);
    expect(after.releaseOrigin).toBe(to);
    expect(result.patch.releaseCountsAsDelay).toBe(true);
    expect(result.changes).toContainEqual(
      expect.objectContaining({ kind: 'release', delay: true }),
    );
  });
});

// covers SVC-REGION-04 (R28)
describe('R28: troca de origem em que a origem anterior também adiou', () => {
  const month = (date: string): Release => ({ precision: 'month', date });
  const year = (date: string): Release => ({ precision: 'year', date });

  /** Stored 15/03/2027 worldwide; IGDB now picks Brazil and still has `worldwide`. */
  function brazilAppears(
    brazil: Release,
    worldwide: Release | null,
    extra: Parameters<typeof makeGame>[0] = {},
  ): ReturnType<typeof applied> {
    return applied(
      game({ release: day('2027-03-15'), ...extra }),
      ok({
        releases: { switch: { ...brazil, origin: 'brazil' } },
        releasesByOrigin: {
          switch: { brazil, ...(worldwide === null ? {} : { worldwide }) },
        },
      }),
    );
  }

  it.each([
    ['as duas para 20/09/2027', day('2027-09-20'), day('2027-09-20')],
    ['a anterior só um dia depois', day('2027-09-20'), day('2027-03-16')],
    ['a anterior só mais vaga', day('2027-09-20'), month('2027-03-01')],
    ['a anterior virou TBD', day('2027-05-20'), TBD],
    ['a mostrada só mais vaga', month('2027-03-01'), day('2027-09-20')],
    ['a mostrada só um dia depois', day('2027-03-16'), day('2027-09-20')],
  ])('R28: conta: %s', (_label, brazil, worldwide) => {
    const { after, result } = brazilAppears(brazil, worldwide);

    expect(after.release).toEqual(brazil);
    expect(after.releaseOrigin).toBe('brazil');
    expect(result.patch.releaseCountsAsDelay).toBe(true);
    expect(result.changes).toContainEqual({
      kind: 'release',
      from: day('2027-03-15'),
      to: brazil,
      delay: true,
    });
  });

  it.each([
    ['a anterior não mudou', day('2027-03-15')],
    ['a anterior foi antecipada', day('2027-03-14')],
    ['a anterior não existe mais', null],
    ['a anterior foi para uma data que já passou', day('2026-12-16')],
  ])('R28: não conta: %s', (_label, worldwide) => {
    const { after, result } = brazilAppears(day('2027-09-20'), worldwide);

    expect(after.release).toEqual(day('2027-09-20'));
    expect(after.releaseOrigin).toBe('brazil');
    expect(result.patch.releaseCountsAsDelay).toBe(false);
    expect(result.changes).toContainEqual(
      expect.objectContaining({ kind: 'release', delay: false }),
    );
  });

  it('R28: a anterior adiou, mas a data mostrada é mais cedo: a data muda e não é adiamento', () => {
    const { after, result } = brazilAppears(
      day('2027-03-10'),
      day('2027-09-20'),
    );

    expect(after.release).toEqual(day('2027-03-10'));
    expect(result.changes).toContainEqual(
      expect.objectContaining({ kind: 'release', delay: false }),
    );
  });

  it('R28: a anterior adiou, mas a data mostrada é a guardada: nada mudou, só a origem', () => {
    const { after, result } = brazilAppears(
      day('2027-03-15'),
      day('2027-09-20'),
    );

    expect(after.releaseOrigin).toBe('brazil');
    expect(result.changes).toEqual([]);
  });

  it('R28: a anterior "2027" foi para "2028", mas a data mostrada fica dentro de 2027: não é adiamento', () => {
    const { result } = brazilAppears(day('2027-09-20'), year('2028-01-01'), {
      release: year('2027-01-01'),
    });

    expect(result.changes).toContainEqual(
      expect.objectContaining({ kind: 'release', delay: false }),
    );
  });

  it('R28: origem não registrada não conta, mesmo com todas as origens mais tarde', () => {
    const { result } = brazilAppears(day('2027-09-20'), day('2027-09-20'), {
      releaseOrigin: 'unknown',
    });

    expect(result.patch.releaseCountsAsDelay).toBe(false);
  });

  it('R28: só a origem anterior é olhada: o adiamento de uma terceira região não conta', () => {
    const { result } = brazilAppears(day('2027-09-20'), day('2027-09-20'), {
      releaseOrigin: 'europe',
    });

    expect(result.patch.releaseCountsAsDelay).toBe(false);
  });

  it('R28: só a plataforma do jogo é olhada', () => {
    const { result } = applied(
      game({ release: day('2027-03-15') }),
      ok({
        releases: { switch: igdbRelease('2027-09-20', 'brazil') },
        releasesByOrigin: {
          switch: { brazil: day('2027-09-20') },
          ps5: { worldwide: day('2027-09-20') },
        },
      }),
    );

    expect(result.patch.releaseCountsAsDelay).toBe(false);
  });

  it('R28: no Steam Deck a origem anterior é lida dos registros do PC', () => {
    const { result } = applied(
      game({ platform: 'steam-deck', release: day('2027-03-15') }),
      ok({
        releases: { pc: igdbRelease('2027-09-20', 'brazil') },
        releasesByOrigin: {
          pc: { brazil: day('2027-09-20'), worldwide: day('2027-09-20') },
        },
      }),
    );

    expect(result.patch.releaseCountsAsDelay).toBe(true);
  });

  it.each([
    ['o antecipado também adiou', day('2027-09-20'), true],
    ['o antecipado não mudou', day('2027-03-15'), false],
  ])(
    'R28: de acesso antecipado para completo na mesma região: %s',
    (_label, early, counts) => {
      const { result } = applied(
        game({ release: day('2027-03-15'), releaseOrigin: 'worldwide:early' }),
        ok({
          releases: { switch: igdbRelease('2027-10-01', 'worldwide') },
          releasesByOrigin: {
            switch: { worldwide: day('2027-10-01'), 'worldwide:early': early },
          },
        }),
      );

      expect(result.patch.releaseCountsAsDelay).toBe(counts);
    },
  );
});

// covers SVC-REFRESH-04, SVC-CAT-01 (S5)
describe('S5: falha de fonte', () => {
  const yesterday = '2026-12-15T15:00:00.000Z';

  it('IGDB em failed: nenhum dado nem a data da última atualização muda; o IGDB entra nas fontes com falha', () => {
    const before = game({ refreshedAt: yesterday });

    const { after, result } = applied(before, failed('source-down'));

    expect(after.release).toEqual(before.release);
    expect(after.releaseOrigin).toBe(before.releaseOrigin);
    expect(after.coverUrl).toBe(before.coverUrl);
    expect(after.categoryGenre).toBe(before.categoryGenre);
    expect(after.refreshedAt).toBe(yesterday);
    expect(after.failedSources).toEqual(['igdb']);
    expect(result.changes).toEqual([]);
  });

  it('not-found também marca a falha e não muda nada', () => {
    const before = game({ refreshedAt: yesterday });

    const { after } = applied(before, failed('not-found'));

    expect(after.failedSources).toEqual(['igdb']);
    expect(after.refreshedAt).toBe(yesterday);
    expect(after.release).toEqual(before.release);
  });

  it('uma atualização seguinte com ok grava o instante e limpa a falha', () => {
    const before = game({ refreshedAt: yesterday, failedSources: ['igdb'] });

    const { after } = applied(before, ok({ coverUrl: null }));

    expect(after.failedSources).toEqual([]);
    expect(typeof after.refreshedAt).toBe('string');
    expect(after.refreshedAt).not.toBe(yesterday);
  });
});
