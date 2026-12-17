import { describe, expect, it } from 'vitest';
import { makeGame } from '../../../tests/factories/game';
import {
  DOWN,
  GONE,
  NONE,
  PLAYTIME_DOWN,
  SKIPPED,
  hltbOk,
  igdbOk,
  igdbWithTime,
  metacriticOk,
  sources,
  type IgdbRelease,
  type SourcesInput,
} from '../../../tests/support/refresh-sources';
import { applyRefresh } from './refresh';

/**
 * The three sources together in `applyRefresh(game, sources, today,
 * requested)` (F06 spec 4.1, S5, S6, S8, S11). Conventions: `requested` is
 * `{ metacriticSlug, hltbId }`, what the request carried; the result is `{
 * patch, changes, failures }`; `failures` lists `{ source: 'igdb' |
 * 'metacritic' | 'hltb', reason }`; the patch writes `failedSources` and, only
 * when some source answered `ok` or `none`, `refreshedAt`. The changes are `{
 * kind: 'score', from, to, ... }`, `{ kind: 'playtime', ... }` and, for a
 * page that was replaced by another (S4), `{ kind: 'source-page', source:
 * 'metacritic' | 'hltb' }`.
 */

const TODAY = '2026-12-16';
const YESTERDAY = '2026-12-15T15:00:00.000Z';

type Game = ReturnType<typeof makeGame>;
type Requested = Parameters<typeof applyRefresh>[3];

function run(
  game: Game,
  input: SourcesInput,
  requested: Requested = {
    metacriticSlug: game.metacriticSlug,
    hltbId: game.hltbId,
  },
): { after: Game; result: ReturnType<typeof applyRefresh> } {
  const result = applyRefresh(game, sources(input), TODAY, requested);
  return { after: { ...game, ...result.patch }, result };
}

/** A game with a score and a time that both came from the sites. */
const known = (extra: Partial<Game> = {}): Game =>
  makeGame({
    platform: 'switch',
    igdbId: 1001,
    release: { precision: 'day', date: '2027-05-20' },
    releaseOrigin: 'worldwide',
    criticScore: 90,
    criticScoreOrigin: 'platform',
    metacriticSlug: 'hades',
    playtimeMain: 10,
    playtimeMainExtra: 20,
    playtimeOrigin: 'hltb',
    hltbId: 62941,
    ...extra,
  });

const NEW_DATE: Record<string, IgdbRelease> = {
  switch: { precision: 'day', date: '2027-09-09', origin: 'worldwide' },
};

const kinds = (result: ReturnType<typeof applyRefresh>): string[] =>
  result.changes.map((change) => change.kind);

const marked = (after: Game): string[] => after.failedSources.toSorted();

// covers SVC-REFRESH-01 (S5, S6)
describe('S5, S6: cada fonte falha sozinha', () => {
  it('S5: Metacritic em falha: a data nova do IGDB e o tempo novo são gravados, a nota fica e só o metacritic é marcado', () => {
    const { after, result } = run(known(), {
      igdb: igdbOk({ releases: NEW_DATE }),
      metacritic: DOWN,
      hltb: hltbOk(12, 22),
    });

    expect(after.release).toEqual({ precision: 'day', date: '2027-09-09' });
    expect(after.playtimeMain).toBe(12);
    expect(after.playtimeMainExtra).toBe(22);
    expect(after.criticScore).toBe(90);
    expect(marked(after)).toEqual(['metacritic']);
    expect(result.failures).toEqual([
      expect.objectContaining({ source: 'metacritic', reason: 'source-down' }),
    ]);
  });

  it('S5: IGDB em falha e as outras ok: nota e tempo são gravados e só o igdb é marcado', () => {
    const { after, result } = run(
      known({ criticScore: null, criticScoreOrigin: null }),
      {
        igdb: DOWN,
        metacritic: metacriticOk(93, { switch: 92 }),
        hltb: hltbOk(23.6, 48.7),
      },
    );

    expect(after.criticScore).toBe(92);
    expect(after.playtimeMain).toBe(23.6);
    expect(after.playtimeMainExtra).toBe(48.7);
    expect(marked(after)).toEqual(['igdb']);
    expect(result.failures).toEqual([
      expect.objectContaining({ source: 'igdb', reason: 'source-down' }),
    ]);
  });

  it('S5: a falha de not-found de um site entra na lista de falhas com o motivo', () => {
    const { after, result } = run(known(), { metacritic: GONE, hltb: GONE });

    expect(marked(after)).toEqual(['hltb', 'metacritic']);
    expect(result.failures).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ source: 'metacritic', reason: 'not-found' }),
        expect.objectContaining({ source: 'hltb', reason: 'not-found' }),
      ]),
    );
    expect(after.criticScore).toBe(90);
    expect(after.playtimeMain).toBe(10);
  });

  describe('falha só no tempo do IGDB', () => {
    const noTime = (extra: Partial<Game> = {}): Game =>
      makeGame({ platform: 'switch', igdbId: 1001, ...extra });
    const withDownTime = igdbOk({ playtime: PLAYTIME_DOWN });

    it('S5: jogo sem tempo com o HowLongToBeat none marca o igdb, que ficou sem a reserva', () => {
      const { after, result } = run(noTime(), {
        igdb: withDownTime,
        hltb: NONE,
      });

      expect(marked(after)).toEqual(['igdb']);
      expect(result.failures.map((failure) => failure.source)).toContain(
        'igdb',
      );
    });

    it('S5: jogo sem tempo com o HowLongToBeat em falha marca o igdb e o hltb', () => {
      const { after } = run(noTime(), { igdb: withDownTime, hltb: DOWN });

      expect(marked(after)).toEqual(['hltb', 'igdb']);
    });

    it('S5: não marca quando o HowLongToBeat deu tempo', () => {
      const { after } = run(noTime(), {
        igdb: withDownTime,
        hltb: hltbOk(23.6, 48.7),
      });

      expect(marked(after)).toEqual([]);
    });

    it('S5: não marca com o tempo do HowLongToBeat guardado', () => {
      const { after } = run(
        noTime({
          playtimeMain: 23.6,
          playtimeMainExtra: 48.7,
          playtimeOrigin: 'hltb',
          hltbId: 62941,
        }),
        { igdb: withDownTime, hltb: NONE },
      );

      expect(marked(after)).toEqual([]);
    });

    it('S5: não marca com o tempo travado', () => {
      const { after } = run(noTime({ lockedFields: ['playtime'] }), {
        igdb: withDownTime,
        hltb: NONE,
      });

      expect(marked(after)).toEqual([]);
    });

    it('S5: os outros dados do IGDB são gravados mesmo com o tempo em falha', () => {
      const { after } = run(
        noTime({ release: { precision: 'tbd', date: null } }),
        {
          igdb: igdbOk({ releases: NEW_DATE, playtime: PLAYTIME_DOWN }),
          hltb: NONE,
        },
      );

      expect(after.release).toEqual({ precision: 'day', date: '2027-09-09' });
    });
  });

  it('S6: fonte skipped mantém a marca que tinha; none a tira; ok a tira', () => {
    const before = known({ failedSources: ['metacritic', 'hltb'] });

    const skipped = run(before, {
      metacritic: SKIPPED,
      hltb: hltbOk(10, 20),
    });
    const none = run(before, { metacritic: NONE, hltb: SKIPPED });

    expect(marked(skipped.after)).toEqual(['metacritic']);
    expect(marked(none.after)).toEqual(['hltb']);
  });

  it('S6: o igdb marcado antes sai quando o IGDB responde ok', () => {
    const { after } = run(known({ failedSources: ['igdb'] }), {
      igdb: igdbOk(),
    });

    expect(marked(after)).toEqual([]);
  });

  it('S6: atualizado em só não muda quando nenhuma fonte respondeu ok ou none', () => {
    const before = known({ refreshedAt: YESTERDAY });

    const allDown = run(before, { igdb: DOWN, metacritic: DOWN, hltb: DOWN });
    const onlySkipped = run(before, {
      igdb: DOWN,
      metacritic: SKIPPED,
      hltb: SKIPPED,
    });
    const siteNone = run(before, {
      igdb: DOWN,
      metacritic: NONE,
      hltb: DOWN,
    });
    const siteOk = run(before, {
      igdb: DOWN,
      metacritic: DOWN,
      hltb: hltbOk(10, 20),
    });

    expect(allDown.after.refreshedAt).toBe(YESTERDAY);
    expect(onlySkipped.after.refreshedAt).toBe(YESTERDAY);
    expect(siteNone.after.refreshedAt).not.toBe(YESTERDAY);
    expect(siteOk.after.refreshedAt).not.toBe(YESTERDAY);
    expect(typeof siteOk.after.refreshedAt).toBe('string');
  });
});

// covers SVC-REFRESH-02 (R25)
describe('R25: cadeados de nota e de tempo', () => {
  const typed = (extra: Partial<Game> = {}): Game =>
    makeGame({
      platform: 'switch',
      igdbId: 1001,
      criticScore: 70,
      criticScoreOrigin: null,
      playtimeMain: 5,
      playtimeMainExtra: 8,
      playtimeOrigin: null,
      lockedFields: ['score', 'playtime'],
      ...extra,
    });
  const input: SourcesInput = {
    metacritic: metacriticOk(93, { switch: 93 }),
    hltb: hltbOk(23.6, 48.7),
  };

  it('R25: com os dois cadeados, nada muda e os cadeados continuam', () => {
    const { after, result } = run(typed(), input);

    expect(after.criticScore).toBe(70);
    expect(after.playtimeMain).toBe(5);
    expect(after.playtimeMainExtra).toBe(8);
    expect(after.lockedFields).toEqual(['score', 'playtime']);
    expect(kinds(result)).toEqual([]);
  });

  it('R25: sem o cadeado da nota, só a nota muda', () => {
    const { after, result } = run(typed({ lockedFields: ['playtime'] }), input);

    expect(after.criticScore).toBe(93);
    expect(after.playtimeMain).toBe(5);
    expect(after.playtimeMainExtra).toBe(8);
    expect(kinds(result)).toEqual(['score']);
  });

  it('R25: sem o cadeado do tempo, só os dois tempos mudam', () => {
    const { after, result } = run(typed({ lockedFields: ['score'] }), input);

    expect(after.criticScore).toBe(70);
    expect(after.playtimeMain).toBe(23.6);
    expect(after.playtimeMainExtra).toBe(48.7);
    expect(kinds(result)).toEqual(['playtime']);
  });

  it('R25: o cadeado do tempo vale também para a reserva do IGDB', () => {
    const { after } = run(typed({ lockedFields: ['playtime'] }), {
      igdb: igdbWithTime(20, 30),
      hltb: NONE,
    });

    expect(after.playtimeMain).toBe(5);
    expect(after.playtimeMainExtra).toBe(8);
  });
});

// covers SVC-REFRESH-03 (S8)
describe('S8: o que conta como mudança', () => {
  const stored = (extra: Partial<Game> = {}): Game =>
    known({
      criticScore: 90,
      criticScoreOrigin: 'platform',
      playtimeMain: 23.6,
      playtimeMainExtra: 48.7,
      ...extra,
    });
  const playtimeChanges = (result: ReturnType<typeof applyRefresh>): number =>
    result.changes.filter((change) => change.kind === 'playtime').length;

  it('S8: 24,5 e 49,6 são gravados e não aparecem nas mudanças', () => {
    const { after, result } = run(stored(), { hltb: hltbOk(24.5, 49.6) });

    expect(after.playtimeMain).toBe(24.5);
    expect(after.playtimeMainExtra).toBe(49.6);
    expect(playtimeChanges(result)).toBe(0);
  });

  it('S8: 24,6 e 48,7 aparecem: mudança de exatamente 1 h', () => {
    const { after, result } = run(stored(), { hltb: hltbOk(24.6, 48.7) });

    expect(after.playtimeMain).toBe(24.6);
    expect(playtimeChanges(result)).toBe(1);
  });

  it('S8: de 47,7 para 48,7 no Main + Extra também aparece (a comparação é em décimos inteiros)', () => {
    const { result } = run(stored({ playtimeMainExtra: 47.7 }), {
      hltb: hltbOk(23.6, 48.7),
    });

    expect(playtimeChanges(result)).toBe(1);
  });

  it('S8: de 4,1 para 5,1 também aparece', () => {
    const { after, result } = run(
      stored({ playtimeMain: 4.1, playtimeMainExtra: 48.7 }),
      { hltb: hltbOk(5.1, 48.7) },
    );

    expect(after.playtimeMain).toBe(5.1);
    expect(playtimeChanges(result)).toBe(1);
  });

  it('S8: uma das horas que não existia aparece, seja qual for a diferença', () => {
    const { after, result } = run(stored({ playtimeMainExtra: null }), {
      hltb: hltbOk(23.6, 48.7),
    });

    expect(after.playtimeMainExtra).toBe(48.7);
    expect(playtimeChanges(result)).toBe(1);
  });

  it('S8: tempo que trocou de fonte aparece, mesmo com diferença de 0,1 h', () => {
    const { result } = run(
      stored({
        playtimeMain: 20,
        playtimeMainExtra: 30,
        playtimeOrigin: 'igdb',
        hltbId: null,
      }),
      { hltb: hltbOk(20.1, 30.1) },
    );

    expect(playtimeChanges(result)).toBe(1);
  });

  it('S8: nota 91 aparece; a mesma nota não aparece', () => {
    const changed = run(stored(), {
      metacritic: metacriticOk(91, { switch: 91 }),
    });
    const same = run(stored(), {
      metacritic: metacriticOk(90, { switch: 90 }),
    });

    expect(kinds(changed.result)).toContain('score');
    expect(changed.after.criticScore).toBe(91);
    expect(kinds(same.result)).not.toContain('score');
  });
});

// covers SVC-REFRESH-04 (S4, S11, R37)
describe('S11, R37: identificação que mudou', () => {
  const asked = { metacriticSlug: 'a', hltbId: 100 };

  it('S11: se o jogo já tem o id 200 no banco, o tempo e o id da resposta são descartados e a nota é gravada', () => {
    const { after } = run(
      known({
        criticScore: null,
        criticScoreOrigin: null,
        metacriticSlug: 'a',
        hltbId: 200,
        playtimeMain: 30,
        playtimeMainExtra: 48.7,
      }),
      {
        metacritic: metacriticOk(null, { switch: 85 }, 'a'),
        hltb: hltbOk(24, null, 100),
      },
      asked,
    );

    expect(after.hltbId).toBe(200);
    expect(after.playtimeMain).toBe(30);
    expect(after.playtimeMainExtra).toBe(48.7);
    expect(after.criticScore).toBe(85);
  });

  it('S11: se o jogo já tem outro endereço no Metacritic, a nota da resposta é descartada', () => {
    const { after } = run(
      known({ metacriticSlug: 'b', criticScore: 70, criticScoreOrigin: null }),
      { metacritic: metacriticOk(null, { switch: 85 }, 'a') },
      asked,
    );

    expect(after.metacriticSlug).toBe('b');
    expect(after.criticScore).toBe(70);
  });

  it('S4: a resposta traz outra página (a 100 não existe mais) só com o Main 24: o jogo com 30 e 48,7 fica só com o Main 24, e o aviso está nas mudanças', () => {
    const { after, result } = run(
      known({
        hltbId: 100,
        playtimeMain: 30,
        playtimeMainExtra: 48.7,
        playtimeOrigin: 'hltb',
      }),
      { hltb: hltbOk(24, null, 300) },
      asked,
    );

    expect(after.hltbId).toBe(300);
    expect(after.playtimeMain).toBe(24);
    expect(after.playtimeMainExtra).toBeNull();
    expect(result.changes).toContainEqual(
      expect.objectContaining({ kind: 'source-page', source: 'hltb' }),
    );
  });

  it('S4: a resposta traz outra página do Metacritic só com a nota geral 82: a nota 85 da plataforma vira 82, geral, com o aviso', () => {
    const { after, result } = run(
      known({
        metacriticSlug: 'a',
        criticScore: 85,
        criticScoreOrigin: 'platform',
      }),
      { metacritic: metacriticOk(82, {}, 'c') },
      asked,
    );

    expect(after.metacriticSlug).toBe('c');
    expect(after.criticScore).toBe(82);
    expect(after.criticScoreOrigin).toBe('overall');
    expect(result.changes).toContainEqual(
      expect.objectContaining({ kind: 'source-page', source: 'metacritic' }),
    );
  });

  it('S4: o valor com cadeado da página antiga é preservado quando a página muda', () => {
    const { after } = run(
      known({
        metacriticSlug: 'a',
        criticScore: 85,
        criticScoreOrigin: null,
        lockedFields: ['score'],
      }),
      { metacritic: metacriticOk(82, {}, 'c') },
      asked,
    );

    expect(after.criticScore).toBe(85);
  });

  it('R37: a primeira identificação (nada guardado antes) não é troca de página e não gera aviso', () => {
    const { result } = run(
      known({ metacriticSlug: null, hltbId: null }),
      {
        metacritic: metacriticOk(82, { switch: 85 }, 'hades'),
        hltb: hltbOk(24, 48, 62941),
      },
      { metacriticSlug: null, hltbId: null },
    );

    expect(kinds(result)).not.toContain('source-page');
  });

  it('R37: a mesma página de antes não gera aviso', () => {
    const { result } = run(
      known(),
      { metacritic: metacriticOk(90, { switch: 90 }), hltb: hltbOk(10, 20) },
      { metacriticSlug: 'hades', hltbId: 62941 },
    );

    expect(kinds(result)).not.toContain('source-page');
  });

  it('S11: a nota gravada é a da plataforma que o jogo tem no momento de gravar', () => {
    const { after } = run(
      known({
        platform: 'ps5',
        criticScore: null,
        criticScoreOrigin: null,
        metacriticSlug: 'a',
        hltbId: 100,
      }),
      { metacritic: metacriticOk(82, { switch: 70, ps5: 91 }, 'a') },
      asked,
    );

    expect(after.criticScore).toBe(91);
  });
});
