import { describe, expect, it } from 'vitest';
import { makeGame } from '../../../tests/factories/game';
import { validateGameEdit } from './edit-game';

/**
 * Conventions (spec 4.1, 4.2; R29): `validateGameEdit(game, form,
 * myPlatforms, today, delayAnswer?)` takes the answer to "Foi adiado ou é
 * correção?" as an optional fifth argument, `'delay'` or `'fix'`. The valid
 * result carries `needsDelayAnswer`, `releaseOrigin` (`null` = typed by hand,
 * `'unknown'` = not recorded), `releaseCountsAsDelay` (the mark of the write;
 * `false` only after a correction) and `watchYear` (R30).
 */

const TODAY = '2026-12-16';
const MY_PLATFORMS = ['switch', 'switch2', 'ps5', 'pc', '3ds'] as const;

const GAME = makeGame({
  title: 'Zelda',
  platform: 'switch',
  release: { precision: 'day', date: '2027-03-15' },
  releaseOrigin: 'worldwide',
  categoryGenre: 'rpg',
});

const FORM = {
  title: 'Zelda',
  platform: 'switch',
  precision: 'day',
  releaseFields: { date: '2027-03-15', month: '', quarter: '', year: '' },
  coverUrl: '',
  categoryGenre: 'rpg',
  accountCategoryId: null,
  startedOn: null,
  abandonedMonth: null,
  // F06 (S14): the five new fields, as typed; empty = the game has no value
  criticScore: '',
  playtimeMainExtra: '',
  playtimeMain: '',
  metacriticLink: '',
  hltbLink: '',
} as const;

type Form = Parameters<typeof validateGameEdit>[1];
type Answer = 'delay' | 'fix';

function validate(
  extra: Partial<Form>,
  answer?: Answer,
  game: ReturnType<typeof makeGame> = GAME,
): ReturnType<typeof validateGameEdit> {
  const form: Form = { ...FORM, ...extra };
  return answer === undefined
    ? validateGameEdit(game, form, MY_PLATFORMS, TODAY)
    : validateGameEdit(game, form, MY_PLATFORMS, TODAY, answer);
}

function valueOf(
  outcome: ReturnType<typeof validateGameEdit>,
): Extract<ReturnType<typeof validateGameEdit>, { ok: true }>['value'] {
  if (!outcome.ok) throw new Error(`refused: ${outcome.reason.join(',')}`);
  return outcome.value;
}

const withDate = (date: string): Partial<Form> => ({
  releaseFields: { date, month: '', quarter: '', year: '' },
});

// covers SVC-FIX-01 (R29)
describe('R29: quando perguntar "Foi adiado ou é correção?"', () => {
  it('R29: 20/05/2027, "2027" e TBD pedem a resposta', () => {
    expect(valueOf(validate(withDate('2027-05-20'))).needsDelayAnswer).toBe(
      true,
    );
    expect(
      valueOf(
        validate({
          precision: 'year',
          releaseFields: { date: '', month: '', quarter: '', year: '2027' },
        }),
      ).needsDelayAnswer,
    ).toBe(true);
    expect(valueOf(validate({ precision: 'tbd' })).needsDelayAnswer).toBe(true);
  });

  it('R29: 01/02/2027 (antecipar) e a mesma data não pedem', () => {
    expect(valueOf(validate(withDate('2027-02-01'))).needsDelayAnswer).toBe(
      false,
    );
    expect(valueOf(validate({})).needsDelayAnswer).toBe(false);
  });

  it('R29: 10/01/2020 não pede (pela data nova o jogo já lançou)', () => {
    expect(valueOf(validate(withDate('2020-01-10'))).needsDelayAnswer).toBe(
      false,
    );
  });

  it('R29: só mudar o título não pede', () => {
    expect(valueOf(validate({ title: 'Outro' })).needsDelayAnswer).toBe(false);
  });

  it('R29: respondida como correção, a gravação leva a marca de que não conta', () => {
    const value = valueOf(validate(withDate('2027-05-20'), 'fix'));

    expect(value.release).toEqual({ precision: 'day', date: '2027-05-20' });
    expect(value.releaseCountsAsDelay).toBe(false);
    expect(value.lockedFields).toContain('release');
  });

  it('R29: respondida como adiamento, a gravação leva a marca de que conta', () => {
    const value = valueOf(validate(withDate('2027-05-20'), 'delay'));

    expect(value.releaseCountsAsDelay).toBe(true);
    expect(value.lockedFields).toContain('release');
  });

  it('R29: a data digitada à mão fica sem origem (nula)', () => {
    expect(
      valueOf(validate(withDate('2027-05-20'), 'delay')).releaseOrigin,
    ).toBeNull();
    expect(valueOf(validate(withDate('2027-02-01'))).releaseOrigin).toBeNull();
  });

  it('R29: a mudança que não contaria é salva sem pergunta e sem a marca de correção', () => {
    const value = valueOf(validate(withDate('2027-02-01')));

    expect(value.releaseCountsAsDelay).toBe(true);
    expect(value.lockedFields).toContain('release');
  });
});

// covers SVC-REGION-03 (R28, S20)
describe('R28, S20: trocar a plataforma sem mudar a data', () => {
  it('S20: a origem da data passa a "unknown" (não registrada)', () => {
    const value = valueOf(validate({ platform: 'ps5' }));

    expect(value.release).toEqual(GAME.release);
    expect(value.releaseOrigin).toBe('unknown');
    expect(value.needsDelayAnswer).toBe(false);
  });

  it('sem mudar a plataforma nem a data a origem continua a registrada', () => {
    expect(valueOf(validate({ title: 'Outro' })).releaseOrigin).toBe(
      'worldwide',
    );
  });
});

// covers SVC-YEAR-01 (R30)
describe('R30: a correção também move a lista De olho', () => {
  const watching = makeGame({
    ownership: 'DE_OLHO',
    watchYear: 2027,
    platform: 'switch',
    release: { precision: 'day', date: '2027-10-15' },
    categoryGenre: 'rpg',
  });

  it('R30: lista 2027, 15/10/2027 → 10/02/2028 (correção) vai para 2028', () => {
    const value = valueOf(validate(withDate('2028-02-10'), 'fix', watching));

    expect(value.watchYear).toBe(2028);
  });

  it('R30: a data corrigida dentro do mesmo ano não muda a lista', () => {
    const value = valueOf(
      validate(withDate('2027-11-20'), undefined, watching),
    );

    expect(value.watchYear).toBe(2027);
  });
});
