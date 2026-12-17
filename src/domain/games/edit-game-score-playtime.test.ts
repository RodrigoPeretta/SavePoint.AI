import { describe, expect, it } from 'vitest';
import { makeGame } from '../../../tests/factories/game';
import { validateGameEdit } from './edit-game';

/**
 * Conventions (F06 spec 4.1, S14): the form of "Editar" gets five fields, all
 * as typed text: `criticScore`, `playtimeMainExtra`, `playtimeMain`,
 * `metacriticLink` and `hltbLink` (empty text = the game has no value). The
 * refusals are `score-invalid`, `playtime-main-extra-invalid`,
 * `playtime-main-invalid`, `metacritic-link-invalid` and
 * `hltb-link-invalid`. The value to write gets `criticScore`,
 * `criticScoreOrigin`, `playtimeMain`, `playtimeMainExtra`, `playtimeOrigin`,
 * `metacriticSlug` and `hltbId`, besides `lockedFields`. The form of an
 * unchanged game has the stored values written the way the screen shows them
 * ("48,7" and the exact page links of S13).
 */

const TODAY = '2026-12-16';
const MY_PLATFORMS = ['switch', 'switch2', 'ps5', 'pc', '3ds'] as const;
const MC_LINK = 'https://www.metacritic.com/game/hades/';
const HLTB_LINK = 'https://howlongtobeat.com/game/62941';

type Game = ReturnType<typeof makeGame>;

/** A game whose score and time came from the sites, with the pages known. */
const AUTO = makeGame({
  title: 'Zelda',
  platform: 'switch',
  igdbId: 1001,
  release: { precision: 'year', date: '2027-01-01' },
  coverUrl: null,
  categoryGenre: 'rpg',
  criticScore: 93,
  criticScoreOrigin: 'platform',
  metacriticSlug: 'hades',
  playtimeMain: 23.6,
  playtimeMainExtra: 48.7,
  playtimeOrigin: 'hltb',
  hltbId: 62941,
});

const FORM = {
  title: 'Zelda',
  platform: 'switch',
  precision: 'year',
  releaseFields: { date: '', month: '', quarter: '', year: '2027' },
  coverUrl: '',
  categoryGenre: 'rpg',
  accountCategoryId: null,
  startedOn: null,
  abandonedMonth: null,
  criticScore: '93',
  playtimeMainExtra: '48,7',
  playtimeMain: '23,6',
  metacriticLink: MC_LINK,
  hltbLink: HLTB_LINK,
} as const;

type Form = Parameters<typeof validateGameEdit>[1];
type Outcome = ReturnType<typeof validateGameEdit>;

function validate(extra: Partial<Form>, game: Game = AUTO): Outcome {
  return validateGameEdit(game, { ...FORM, ...extra }, MY_PLATFORMS, TODAY);
}

function value(outcome: Outcome): Extract<Outcome, { ok: true }>['value'] {
  if (!outcome.ok) throw new Error(`refused: ${outcome.reason.join(', ')}`);
  return outcome.value;
}

function reasons(outcome: Outcome): readonly string[] {
  return outcome.ok ? [] : outcome.reason;
}

// covers SVC-EDIT-01 (R38, R17, S14)
describe('R38: nota e horas à mão', () => {
  it.each(['0', '100', '93', '1'])('R38: a nota "%s" é aceita', (typed) => {
    expect(validate({ criticScore: typed }).ok).toBe(true);
  });

  it.each(['-1', '101', '8,5', '8.5', 'abc', '1e2'])(
    'R38: a nota "%s" é recusada',
    (typed) => {
      expect(reasons(validate({ criticScore: typed }))).toEqual([
        'score-invalid',
      ]);
    },
  );

  it.each(['48,7', '48.7', '0,1', '9999,9', '10', ' 12,5 '])(
    'R38: as horas "%s" são aceitas',
    (typed) => {
      expect(validate({ playtimeMainExtra: typed }).ok).toBe(true);
      expect(validate({ playtimeMain: typed }).ok).toBe(true);
    },
  );

  it.each(['0', '0,0', '10000', '1,25', '-1', 'abc'])(
    'R38: as horas "%s" são recusadas, em cada um dos dois campos',
    (typed) => {
      expect(reasons(validate({ playtimeMainExtra: typed }))).toEqual([
        'playtime-main-extra-invalid',
      ]);
      expect(reasons(validate({ playtimeMain: typed }))).toEqual([
        'playtime-main-invalid',
      ]);
    },
  );

  it('R38: vírgula ou ponto dão o mesmo número', () => {
    const comma = value(validate({ playtimeMainExtra: '50,5' }));
    const dot = value(validate({ playtimeMainExtra: '50.5' }));

    expect(comma.playtimeMainExtra).toBe(50.5);
    expect(dot.playtimeMainExtra).toBe(50.5);
  });

  it('R17: salvar sem mudar não muda a origem nem os cadeados', () => {
    const saved = value(validate({}));

    expect(saved.lockedFields).toEqual([]);
    expect(saved.criticScore).toBe(93);
    expect(saved.criticScoreOrigin).toBe('platform');
    expect(saved.playtimeMain).toBe(23.6);
    expect(saved.playtimeMainExtra).toBe(48.7);
    expect(saved.playtimeOrigin).toBe('hltb');
    expect(saved.metacriticSlug).toBe('hades');
    expect(saved.hltbId).toBe(62941);
  });

  it('R17: mudar a nota põe o cadeado dela e tira a origem, sem mexer no tempo', () => {
    const saved = value(validate({ criticScore: '88' }));

    expect(saved.criticScore).toBe(88);
    expect(saved.criticScoreOrigin).toBeNull();
    expect(saved.lockedFields).toEqual(['score']);
    expect(saved.playtimeOrigin).toBe('hltb');
  });

  it('R17: mudar uma das horas põe o cadeado do tempo e tira a origem dos dois', () => {
    const saved = value(validate({ playtimeMainExtra: '50,5' }));

    expect(saved.playtimeMainExtra).toBe(50.5);
    expect(saved.playtimeMain).toBe(23.6);
    expect(saved.playtimeOrigin).toBeNull();
    expect(saved.lockedFields).toEqual(['playtime']);
    expect(saved.criticScoreOrigin).toBe('platform');
  });

  it('R17: nota e horas mudadas juntas põem os dois cadeados', () => {
    const saved = value(validate({ criticScore: '88', playtimeMain: '25' }));

    expect(saved.lockedFields).toEqual(['score', 'playtime']);
  });

  it('R17: apagar a nota também põe o cadeado: é como dizer que o jogo não tem nota', () => {
    const saved = value(validate({ criticScore: '' }));

    expect(saved.criticScore).toBeNull();
    expect(saved.criticScoreOrigin).toBeNull();
    expect(saved.lockedFields).toEqual(['score']);
  });

  it('R17: apagar uma das horas também põe o cadeado do tempo', () => {
    const saved = value(validate({ playtimeMainExtra: '' }));

    expect(saved.playtimeMainExtra).toBeNull();
    expect(saved.playtimeMain).toBe(23.6);
    expect(saved.playtimeOrigin).toBeNull();
    expect(saved.lockedFields).toEqual(['playtime']);
  });

  it('R17, R38: apagar a nota e colar um link novo do Metacritic na mesma gravação não põe cadeado', () => {
    const saved = value(
      validate({
        criticScore: '',
        metacriticLink: 'https://www.metacritic.com/game/hades-2/',
      }),
    );

    expect(saved.criticScore).toBeNull();
    expect(saved.metacriticSlug).toBe('hades-2');
    expect(saved.lockedFields).toEqual([]);
  });

  it('R17, R38: apagar o tempo e colar um link novo do HowLongToBeat na mesma gravação não põe cadeado', () => {
    const saved = value(
      validate({
        playtimeMainExtra: '',
        playtimeMain: '',
        hltbLink: 'https://howlongtobeat.com/game/70000',
      }),
    );

    expect(saved.playtimeMain).toBeNull();
    expect(saved.playtimeMainExtra).toBeNull();
    expect(saved.hltbId).toBe(70000);
    expect(saved.lockedFields).toEqual([]);
  });

  it('R17: o cadeado que já existia continua ao salvar sem mudar o campo', () => {
    const locked = makeGame({ ...AUTO, lockedFields: ['score'] });

    expect(value(validate({}, locked)).lockedFields).toEqual(['score']);
  });

  it('as recusas dos cinco campos vêm juntas, e a lista tem cada uma só uma vez', () => {
    const refused = reasons(
      validate({
        criticScore: '101',
        playtimeMainExtra: '0',
        playtimeMain: '1,25',
        metacriticLink: 'https://example.com/game/x/',
        hltbLink: 'https://example.com/game/1',
      }),
    );

    expect(refused.toSorted()).toEqual(
      [
        'hltb-link-invalid',
        'metacritic-link-invalid',
        'playtime-main-extra-invalid',
        'playtime-main-invalid',
        'score-invalid',
      ].toSorted(),
    );
  });
});

// covers SVC-EDIT-02 (R38)
describe('R38: os links no formulário', () => {
  it('R38: o link do Metacritic de outra seção ou de outro site é recusado, e o do HowLongToBeat também', () => {
    expect(
      reasons(
        validate({ metacriticLink: 'https://www.metacritic.com/movie/x/' }),
      ),
    ).toEqual(['metacritic-link-invalid']);
    expect(
      reasons(validate({ hltbLink: 'https://howlongtobeat.com/?q=hades' })),
    ).toEqual(['hltb-link-invalid']);
    expect(reasons(validate({ hltbLink: 'howlongtobeat.com/game/1' }))).toEqual(
      ['hltb-link-invalid'],
    );
  });

  it('R38: o link com a página de críticas dá o mesmo endereço', () => {
    const saved = value(
      validate({
        metacriticLink:
          'https://www.metacritic.com/game/hades/critic-reviews/?platform=pc',
      }),
    );

    expect(saved.metacriticSlug).toBe('hades');
    expect(saved.criticScore).toBe(93);
  });

  it('R38: campo de link vazio tira a identificação guardada', () => {
    const saved = value(validate({ metacriticLink: '', hltbLink: '' }));

    expect(saved.metacriticSlug).toBeNull();
    expect(saved.hltbId).toBeNull();
  });
});

// covers SVC-EDIT-03 (R38, R17)
describe('R38: valor antigo ao trocar o link ou a plataforma', () => {
  it('R38: link novo do HowLongToBeat apaga os dois tempos e mantém a nota', () => {
    const saved = value(
      validate({ hltbLink: 'https://howlongtobeat.com/game/70000' }),
    );

    expect(saved.hltbId).toBe(70000);
    expect(saved.playtimeMain).toBeNull();
    expect(saved.playtimeMainExtra).toBeNull();
    expect(saved.playtimeOrigin).toBeNull();
    expect(saved.criticScore).toBe(93);
    expect(saved.criticScoreOrigin).toBe('platform');
    expect(saved.lockedFields).toEqual([]);
  });

  it('R38: link novo do Metacritic apaga a nota e mantém os tempos', () => {
    const saved = value(
      validate({ metacriticLink: 'https://www.metacritic.com/game/hades-2/' }),
    );

    expect(saved.metacriticSlug).toBe('hades-2');
    expect(saved.criticScore).toBeNull();
    expect(saved.criticScoreOrigin).toBeNull();
    expect(saved.playtimeMain).toBe(23.6);
    expect(saved.playtimeMainExtra).toBe(48.7);
    expect(saved.playtimeOrigin).toBe('hltb');
    expect(saved.lockedFields).toEqual([]);
  });

  it('R38: apagar o link do Metacritic apaga a nota que veio dele; apagar o do HowLongToBeat apaga os tempos', () => {
    const noMetacritic = value(validate({ metacriticLink: '' }));
    const noHltb = value(validate({ hltbLink: '' }));

    expect(noMetacritic.metacriticSlug).toBeNull();
    expect(noMetacritic.criticScore).toBeNull();
    expect(noMetacritic.playtimeMain).toBe(23.6);
    expect(noHltb.hltbId).toBeNull();
    expect(noHltb.playtimeMain).toBeNull();
    expect(noHltb.playtimeMainExtra).toBeNull();
    expect(noHltb.criticScore).toBe(93);
  });

  it('R38: plataforma nova apaga a nota e mantém os tempos e o endereço da página', () => {
    const saved = value(validate({ platform: 'ps5' }));

    expect(saved.criticScore).toBeNull();
    expect(saved.criticScoreOrigin).toBeNull();
    expect(saved.playtimeMain).toBe(23.6);
    expect(saved.playtimeMainExtra).toBe(48.7);
    expect(saved.metacriticSlug).toBe('hades');
    expect(saved.hltbId).toBe(62941);
    expect(saved.lockedFields).toEqual([]);
  });

  it('R17: valor com cadeado não é apagado, nem ao trocar o link nem a plataforma', () => {
    const locked = makeGame({
      ...AUTO,
      criticScoreOrigin: null,
      playtimeOrigin: null,
      lockedFields: ['score', 'playtime'],
    });

    const newLinks = value(
      validate(
        {
          metacriticLink: 'https://www.metacritic.com/game/hades-2/',
          hltbLink: 'https://howlongtobeat.com/game/70000',
        },
        locked,
      ),
    );
    const newPlatform = value(validate({ platform: 'ps5' }, locked));

    for (const saved of [newLinks, newPlatform]) {
      expect(saved.criticScore).toBe(93);
      expect(saved.playtimeMain).toBe(23.6);
      expect(saved.playtimeMainExtra).toBe(48.7);
      expect(saved.lockedFields).toEqual(['score', 'playtime']);
    }
  });

  it('R38: nota digitada e destravada não é apagada ao trocar a plataforma', () => {
    const typed = makeGame({
      ...AUTO,
      criticScore: 88,
      criticScoreOrigin: null,
    });

    const saved = value(
      validate({ platform: 'ps5', criticScore: '88' }, typed),
    );

    expect(saved.criticScore).toBe(88);
    expect(saved.lockedFields).toEqual([]);
  });

  it('R38: link novo com a nota digitada na mesma gravação guarda a nota digitada, com cadeado', () => {
    const saved = value(
      validate({
        metacriticLink: 'https://www.metacritic.com/game/hades-2/',
        criticScore: '88',
      }),
    );

    expect(saved.metacriticSlug).toBe('hades-2');
    expect(saved.criticScore).toBe(88);
    expect(saved.criticScoreOrigin).toBeNull();
    expect(saved.lockedFields).toEqual(['score']);
  });

  it('R38: plataforma nova com a nota digitada na mesma gravação guarda a nota digitada, com cadeado', () => {
    const saved = value(validate({ platform: 'ps5', criticScore: '70' }));

    expect(saved.criticScore).toBe(70);
    expect(saved.lockedFields).toEqual(['score']);
  });
});
