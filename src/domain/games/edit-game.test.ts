import { describe, expect, it } from 'vitest';
import { makeGame } from '../../../tests/factories/game';
import { validateGameEdit } from './edit-game';

/**
 * Convention: the input is the form as typed: `{ title, platform, precision,
 * releaseFields, coverUrl, categoryGenre, accountCategoryId, startedOn,
 * abandonedMonth }` (`precision` and `releaseFields` as the arguments of
 * `releaseFromFields`; `coverUrl` the typed text, `''` = no cover). The value
 * is the fields to write (`title`, `platform`, `release`, `coverUrl`,
 * `categoryGenre`, `accountCategoryId`, `startedOn`, `abandonedMonth`,
 * `lockedFields`).
 */

const TODAY = '2026-12-10';
const MY_PLATFORMS = ['switch', 'switch2', 'ps5', 'pc', '3ds'] as const;

const GAME = makeGame({
  title: 'Zelda',
  platform: 'switch',
  release: { precision: 'year', date: '2027-01-01' },
  coverUrl: null,
  categoryGenre: 'rpg',
});

/** A form that equals the stored game: valid and unchanged. */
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
  // F06 (S14): the five new fields, as typed; empty = the game has no value
  criticScore: '',
  playtimeMainExtra: '',
  playtimeMain: '',
  metacriticLink: '',
  hltbLink: '',
} as const;

type Form = Parameters<typeof validateGameEdit>[1];

function validate(
  extra: Partial<Form>,
  game: ReturnType<typeof makeGame> = GAME,
): ReturnType<typeof validateGameEdit> {
  const form: Form = { ...FORM, ...extra };
  return validateGameEdit(game, form, MY_PLATFORMS, TODAY);
}

function reasons(
  outcome: ReturnType<typeof validateGameEdit>,
): readonly string[] {
  return outcome.ok ? [] : outcome.reason;
}

// covers SVC-EDIT-01 (S4, S5)
describe('S4, S5: validação do formulário Editar', () => {
  it('S5: o formulário sem mudança é aceito, sem cadeado novo', () => {
    const outcome = validate({});

    expect(outcome.ok).toBe(true);
    expect(outcome.ok && outcome.value.lockedFields).toEqual([]);
  });

  it('S5: título só com espaços é title-required e com 201 caracteres é title-too-long', () => {
    expect(reasons(validate({ title: '  ' }))).toEqual(['title-required']);
    expect(reasons(validate({ title: 'a'.repeat(201) }))).toEqual([
      'title-too-long',
    ]);
    expect(validate({ title: 'a'.repeat(200) }).ok).toBe(true);
  });

  it('S5: lançamento com ano 2037 é release-year-out-of-range', () => {
    expect(
      reasons(
        validate({
          releaseFields: { date: '', month: '', quarter: '', year: '2037' },
        }),
      ),
    ).toEqual(['release-year-out-of-range']);
  });

  it('S5: capa que não é https ou com 501 caracteres é cover-invalid; vazia é sem capa', () => {
    expect(reasons(validate({ coverUrl: 'http://x/a.png' }))).toEqual([
      'cover-invalid',
    ]);
    expect(
      reasons(validate({ coverUrl: `https://x/${'a'.repeat(493)}` })),
    ).toEqual(['cover-invalid']);
    const empty = validate({ coverUrl: '' });
    expect(empty.ok && empty.value.coverUrl).toBeNull();
  });

  it('R5: plataforma fora de Minhas plataformas é recusada, mas a atual do jogo é aceita', () => {
    expect(reasons(validate({ platform: 'xbox-one' }))).toEqual([
      'platform-not-allowed',
    ]);
    const ps4Game = makeGame({ ...GAME, platform: 'ps4' });
    expect(validate({ platform: 'ps4' }, ps4Game).ok).toBe(true);
  });

  it('S5: data de início no futuro é started-on-future e hoje é aceita', () => {
    const playing = makeGame({ ...GAME, backlogStatus: 'JOGANDO' });

    expect(reasons(validate({ startedOn: '2026-12-11' }, playing))).toEqual([
      'started-on-future',
    ]);
    expect(validate({ startedOn: '2026-12-10' }, playing).ok).toBe(true);
  });

  it('S5: sem categoria é category-required', () => {
    expect(
      reasons(validate({ categoryGenre: null, accountCategoryId: null })),
    ).toEqual(['category-required']);
  });

  it('S5: várias recusas vêm juntas, título antes da categoria', () => {
    const outcome = validate({
      title: '  ',
      categoryGenre: null,
      accountCategoryId: null,
    });

    expect(reasons(outcome)).toEqual(['title-required', 'category-required']);
  });

  it('S5: mês de abandono futuro é month-out-of-range', () => {
    const abandoned = makeGame({
      ...GAME,
      backlogStatus: 'ABANDONADO',
      abandonedMonth: '2026-11-01',
    });

    expect(reasons(validate({ abandonedMonth: '2027-01' }, abandoned))).toEqual(
      ['month-out-of-range'],
    );
  });

  it('R17: mudar o lançamento no formulário trava o lançamento, mudar o título não trava nada', () => {
    const quarter = validate({
      precision: 'quarter',
      releaseFields: { date: '', month: '', quarter: '2', year: '2027' },
    });
    const title = validate({ title: 'Zelda TOTK' });

    expect(quarter.ok && quarter.value.release).toEqual({
      precision: 'quarter',
      date: '2027-04-01',
    });
    expect(quarter.ok && quarter.value.lockedFields).toEqual(['release']);
    expect(title.ok && title.value.lockedFields).toEqual([]);
  });
});
