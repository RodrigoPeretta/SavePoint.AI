import { describe, expect, it } from 'vitest';
import { makeGame } from '../../../tests/factories/game';
import {
  DOWN,
  NONE,
  PLAYTIME_DOWN,
  SKIPPED,
  hltbOk,
  igdbOk,
  igdbWithTime,
  sources,
  type SourcesInput,
} from '../../../tests/support/refresh-sources';
import { applyRefresh } from './refresh';

/**
 * The play time of the Atualizar (R36, R26, R25), proved through
 * `applyRefresh`. Conventions (F06 spec 4.1, 4.2): the patch writes
 * `playtimeMain`, `playtimeMainExtra` (`null` = empty), `playtimeOrigin`
 * (`'hltb'` or `'igdb'`) and `hltbId`; a time that changed enough is the
 * change `{ kind: 'playtime', ... }`. `requested` defaults to the
 * identification the game already has.
 */

const TODAY = '2026-12-16';

type Game = ReturnType<typeof makeGame>;

function run(
  game: Game,
  input: SourcesInput,
): { after: Game; result: ReturnType<typeof applyRefresh> } {
  const result = applyRefresh(game, sources(input), TODAY, {
    metacriticSlug: game.metacriticSlug,
    hltbId: game.hltbId,
  });
  return { after: { ...game, ...result.patch }, result };
}

const game = (extra: Partial<Game> = {}): Game =>
  makeGame({ platform: 'switch', igdbId: 1001, ...extra });

const times = (
  after: Game,
): [number | null, number | null, 'hltb' | 'igdb' | null] => [
  after.playtimeMain,
  after.playtimeMainExtra,
  after.playtimeOrigin,
];

const IGDB_20_30 = igdbWithTime(20, 30);

// covers SVC-TIME-01 (R36, R26)
describe('R36: tempo do HowLongToBeat', () => {
  it('R36: grava Main e Main + Extra do HowLongToBeat, com o id da página', () => {
    const { after } = run(game(), {
      igdb: IGDB_20_30,
      hltb: hltbOk(23.6, 48.7),
    });

    expect(times(after)).toEqual([23.6, 48.7, 'hltb']);
    expect(after.hltbId).toBe(62941);
  });

  it('R36: com só o Main, grava só o Main e deixa o Main + Extra vazio, mesmo com o IGDB tendo o dele', () => {
    const { after } = run(game(), {
      igdb: IGDB_20_30,
      hltb: hltbOk(22, null),
    });

    expect(times(after)).toEqual([22, null, 'hltb']);
  });

  it('R36: tempo zero do HowLongToBeat vale como sem tempo naquele campo', () => {
    const { after } = run(game(), {
      igdb: IGDB_20_30,
      hltb: hltbOk(22, 0),
    });

    expect(times(after)).toEqual([22, null, 'hltb']);
  });

  it('R36: jogo com tempo do IGDB 20 e 30 e o HowLongToBeat só com o Main 22 fica com Main 22, sem Main + Extra (os dois vêm da mesma fonte)', () => {
    const { after } = run(
      game({ playtimeMain: 20, playtimeMainExtra: 30, playtimeOrigin: 'igdb' }),
      { igdb: IGDB_20_30, hltb: hltbOk(22, null) },
    );

    expect(times(after)).toEqual([22, null, 'hltb']);
  });

  it('R26: jogo com 23,6 e 48,7 do HowLongToBeat, que agora só tem o Main 24, fica com 24 e 48,7', () => {
    const { after } = run(
      game({
        playtimeMain: 23.6,
        playtimeMainExtra: 48.7,
        playtimeOrigin: 'hltb',
        hltbId: 62941,
      }),
      { hltb: hltbOk(24, null) },
    );

    expect(times(after)).toEqual([24, 48.7, 'hltb']);
  });

  it('R36: 23,6 e 50,5 digitados e destravados, com o HowLongToBeat só com o Main 24: ficam só os do HowLongToBeat, o Main 24', () => {
    const { after } = run(
      game({
        playtimeMain: 23.6,
        playtimeMainExtra: 50.5,
        playtimeOrigin: null,
      }),
      { hltb: hltbOk(24, null) },
    );

    expect(times(after)).toEqual([24, null, 'hltb']);
  });

  it('R36: o HowLongToBeat que respondeu sem nenhuma hora vale como "não tem", e o IGDB entra', () => {
    const { after } = run(game(), {
      igdb: IGDB_20_30,
      hltb: hltbOk(null, null),
    });

    expect(times(after)).toEqual([20, 30, 'igdb']);
  });
});

// covers SVC-TIME-02 (R36)
describe('R36: reserva do IGDB', () => {
  it('R36: HowLongToBeat respondeu que não tem: jogo sem tempo fica com 20 e 30, do IGDB', () => {
    const { after } = run(game(), { igdb: IGDB_20_30, hltb: NONE });

    expect(times(after)).toEqual([20, 30, 'igdb']);
  });

  it('R36: HowLongToBeat respondeu que não tem: tempo antigo do IGDB passa para o novo', () => {
    const { after } = run(
      game({ playtimeMain: 18, playtimeMainExtra: 25, playtimeOrigin: 'igdb' }),
      { igdb: IGDB_20_30, hltb: NONE },
    );

    expect(times(after)).toEqual([20, 30, 'igdb']);
  });

  it('R36: HowLongToBeat respondeu que não tem: o tempo do HowLongToBeat já guardado não muda', () => {
    const { after, result } = run(
      game({
        playtimeMain: 23.6,
        playtimeMainExtra: 48.7,
        playtimeOrigin: 'hltb',
        hltbId: 62941,
      }),
      { igdb: IGDB_20_30, hltb: NONE },
    );

    expect(times(after)).toEqual([23.6, 48.7, 'hltb']);
    expect(result.changes.filter((c) => c.kind === 'playtime')).toEqual([]);
  });

  it('R36: HowLongToBeat respondeu que não tem: tempo digitado e destravado vira 20 e 30, do IGDB', () => {
    const { after } = run(
      game({ playtimeMain: 5, playtimeMainExtra: 8, playtimeOrigin: null }),
      { igdb: IGDB_20_30, hltb: NONE },
    );

    expect(times(after)).toEqual([20, 30, 'igdb']);
  });

  it.each([
    ['falhou', DOWN],
    ['foi pulado', SKIPPED],
  ])(
    'R36: HowLongToBeat %s: jogo sem nenhum tempo recebe 20 e 30, do IGDB',
    (_label, hltb) => {
      const { after } = run(game(), { igdb: IGDB_20_30, hltb });

      expect(times(after)).toEqual([20, 30, 'igdb']);
    },
  );

  it.each([
    ['falhou', DOWN],
    ['foi pulado', SKIPPED],
  ])(
    'R36: HowLongToBeat %s: jogo com só um dos tempos, de qualquer origem, não muda',
    (_label, hltb) => {
      for (const origin of ['hltb', 'igdb', null] as const) {
        const { after } = run(
          game({
            playtimeMain: 22,
            playtimeMainExtra: null,
            playtimeOrigin: origin,
          }),
          { igdb: IGDB_20_30, hltb },
        );

        expect(times(after), String(origin)).toEqual([22, null, origin]);
      }
    },
  );

  it('R36: HowLongToBeat falhou: o tempo antigo do IGDB não é trocado pelo novo, porque os dois tempos não estão vazios', () => {
    const { after } = run(
      game({ playtimeMain: 18, playtimeMainExtra: 25, playtimeOrigin: 'igdb' }),
      { igdb: IGDB_20_30, hltb: DOWN },
    );

    expect(times(after)).toEqual([18, 25, 'igdb']);
  });

  it('R36: IGDB sem tempo (ok sem números) ou com a consulta de tempo em falha não muda nada', () => {
    for (const igdb of [
      igdbOk(),
      igdbWithTime(null, null),
      igdbOk({ playtime: PLAYTIME_DOWN }),
    ]) {
      const { after } = run(game(), { igdb, hltb: NONE });

      expect(times(after), JSON.stringify(igdb)).toEqual([null, null, null]);
    }
  });
});
