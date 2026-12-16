import { describe, expect, it } from 'vitest';
import { makeGame } from '../../../tests/factories/game';
import type { Release } from './release';
import { applyRefresh } from './refresh';

/**
 * Conventions (spec 4.1, 4.4): `applyRefresh(game, sources, today)` takes the
 * `sources` of the `/api/game-data` response and returns `{ patch, changes }`.
 * `patch` holds the camelCase fields to write (`release`, `releaseOrigin`,
 * `releaseCountsAsDelay`, `coverUrl`, `categoryGenre`, `accountCategoryId`,
 * `watchYear`, `refreshedAt`, `failedSources`); a field the patch leaves out
 * stays as it is, so the tests read `{ ...game, ...patch }`. `changes` is the
 * list the Detalhe and the summary show: `{ kind: 'release', from, to, delay }`,
 * `{ kind: 'watch-year', from, to }`, `{ kind: 'cover' }` and
 * `{ kind: 'category', from, to }` (genre keys).
 */

const TODAY = '2026-12-16';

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
}

type Sources = Parameters<typeof applyRefresh>[1];

function ok(data: Partial<IgdbData> = {}): Sources {
  return {
    igdb: {
      status: 'ok',
      data: { coverUrl: null, genres: [], releases: {}, ...data },
    },
  } as Sources;
}

function failed(reason: 'source-down' | 'not-found' = 'source-down'): Sources {
  return { igdb: { status: 'failed', reason } } as Sources;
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
  sources: Sources,
): {
  after: ReturnType<typeof makeGame>;
  result: ReturnType<typeof applyRefresh>;
} {
  const result = applyRefresh(before, sources, TODAY);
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

    const second = applyRefresh(first.after, sources, TODAY);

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
describe('R28: troca de origem muda a data e não conta como adiamento', () => {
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
