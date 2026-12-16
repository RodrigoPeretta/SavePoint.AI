import { describe, expect, it } from 'vitest';
import { buildNewGame } from './new-game';

/**
 * Conventions (spec 4.1; R31): the input of `buildNewGame` gains
 * `suggestedGenre` (the genre key IGDB suggests for the result, R11; `null`
 * when it suggests none) and `releaseOrigin` (the origin of the release picked
 * from the result; `null` when typed by hand). The value gains `lockedFields`
 * and `releaseOrigin`.
 */

const TODAY = '2026-12-16';

function build(
  overrides: Record<string, unknown> = {},
): ReturnType<typeof buildNewGame> {
  const input = {
    title: 'Z1',
    platform: 'switch',
    igdbId: 101,
    coverUrl: null,
    release: { precision: 'day', date: '2027-03-15' },
    categoryGenre: 'adventure',
    accountCategoryId: null,
    destination: 'owned',
    suggestedGenre: 'adventure',
    releaseOrigin: 'worldwide',
    ...overrides,
  };
  return buildNewGame(input as never, TODAY);
}

function locked(outcome: ReturnType<typeof buildNewGame>): readonly string[] {
  if (!outcome.ok) throw new Error(`refused: ${outcome.reason}`);
  return (outcome.value as unknown as { lockedFields: string[] }).lockedFields;
}

// covers SVC-CAT-01 (R31)
describe('R31: categoria trocada ao adicionar ganha cadeado', () => {
  it('R31: com a categoria sugerida ("Aventura") não há cadeado', () => {
    expect(locked(build())).toEqual([]);
  });

  it('R31: com outra categoria do catálogo ("RPG") a categoria ganha cadeado', () => {
    expect(locked(build({ categoryGenre: 'rpg' }))).toEqual(['category']);
  });

  it('R31: com categoria criada pela conta a categoria ganha cadeado', () => {
    const outcome = build({
      categoryGenre: null,
      accountCategoryId: '99999999-9999-4999-8999-999999999999',
    });

    expect(locked(outcome)).toEqual(['category']);
  });

  it('R31: sem sugestão do IGDB a categoria escolhida ganha cadeado', () => {
    expect(locked(build({ suggestedGenre: null }))).toEqual(['category']);
  });

  it('R31: cadastro sem IGDB não ganha cadeado', () => {
    const outcome = build({
      igdbId: null,
      suggestedGenre: null,
      releaseOrigin: null,
    });

    expect(locked(outcome)).toEqual([]);
  });

  it('a origem do lançamento escolhido segue para o jogo (e é nula no cadastro à mão)', () => {
    const fromIgdb = build({ releaseOrigin: 'brazil' });
    const byHand = build({ igdbId: null, releaseOrigin: null });

    expect(fromIgdb.ok && fromIgdb.value).toMatchObject({
      releaseOrigin: 'brazil',
    });
    expect(byHand.ok && byHand.value).toMatchObject({ releaseOrigin: null });
  });
});
