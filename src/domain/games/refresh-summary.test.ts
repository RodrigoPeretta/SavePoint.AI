import { describe, expect, it } from 'vitest';
import { makeGame } from '../../../tests/factories/game';
import { refreshable, summarize } from './refresh-summary';

/**
 * Conventions (spec 4.1): `summarize(results, cancelled = null)` reads one
 * result per game, `{ gameId, title, status: 'refreshed', changes }`,
 * `{ gameId, title, status: 'failed' }` or `{ gameId, title, status:
 * 'no-igdb' }` (`changes` as `applyRefresh` lists them; F06: a `refreshed`
 * result also has `failures`, the sources that failed), and returns the text
 * of the summary; `cancelled` is `{ done, total }` when the sequence was
 * cancelled. `refreshable(games)` returns the games with IGDB, in order.
 */

type Results = Parameters<typeof summarize>[0];

const DAY = { precision: 'day', date: '2027-03-15' } as const;
const LATER = { precision: 'day', date: '2027-05-20' } as const;

let next = 0;

function refreshed(
  changes: object[],
  failures: object[] = [],
): Results[number] {
  next += 1;
  return {
    gameId: `id-${String(next)}`,
    title: `Jogo ${String(next)}`,
    status: 'refreshed',
    changes,
    failures,
  } as Results[number];
}

function other(status: 'failed' | 'no-igdb'): Results[number] {
  next += 1;
  return {
    gameId: `id-${String(next)}`,
    title: `Jogo ${String(next)}`,
    status,
  } as Results[number];
}

const delayed = (): Results[number] =>
  refreshed([{ kind: 'release', from: DAY, to: LATER, delay: true }]);
const newDate = (): Results[number] =>
  refreshed([{ kind: 'release', from: LATER, to: DAY, delay: false }]);
const newCover = (): Results[number] => refreshed([{ kind: 'cover' }]);
const nothing = (): Results[number] => refreshed([]);
const newScore = (failures: object[] = []): Results[number] =>
  refreshed([{ kind: 'score', from: null, to: 93 }], failures);
const newTime = (): Results[number] =>
  refreshed([{ kind: 'playtime', origin: 'hltb' }]);
const hltbDown = { source: 'hltb', reason: 'source-down' };
const metacriticDown = { source: 'metacritic', reason: 'source-down' };

// covers SVC-SUM-01 (R32)
describe('R32: resumo do Atualizar tudo', () => {
  it('R32: 2 adiados, 1 data nova, 1 capa nova, 3 sem IGDB e 1 falha', () => {
    const results: Results = [
      delayed(),
      delayed(),
      newDate(),
      newCover(),
      nothing(),
      other('no-igdb'),
      other('no-igdb'),
      other('no-igdb'),
      other('failed'),
    ];

    expect(summarize(results)).toBe(
      '2 adiados · 1 data nova · 1 capa nova · 3 sem IGDB · 1 falha',
    );
  });

  it('a categoria nova também entra, depois da capa', () => {
    const results: Results = [
      delayed(),
      refreshed([{ kind: 'category', from: 'rpg', to: 'adventure' }]),
    ];

    expect(summarize(results)).toBe('1 adiado · 1 categoria nova');
  });

  it('o singular aparece com 1 ("1 adiado") e os tipos zerados não aparecem', () => {
    expect(summarize([delayed(), nothing()])).toBe('1 adiado');
    expect(summarize([other('failed')])).toBe('1 falha');
  });

  it('sem nada a contar, "Nada mudou."', () => {
    expect(summarize([nothing(), nothing()])).toBe('Nada mudou.');
    expect(summarize([])).toBe('Nada mudou.');
  });

  it('cancelado em 7 de 31 começa por "Cancelado em 7 de 31"', () => {
    const text = summarize([delayed(), newCover()], { done: 7, total: 31 });

    expect(text.startsWith('Cancelado em 7 de 31')).toBe(true);
    expect(text).toContain('1 adiado');
    expect(text).toContain('1 capa nova');
  });

  it('cancelado sem mudança também começa por "Cancelado em"', () => {
    const text = summarize([nothing()], { done: 1, total: 4 });

    expect(text.startsWith('Cancelado em 1 de 4')).toBe(true);
  });
});

// covers SVC-SUM-01 (S9)
describe('S9: notas e tempos no resumo', () => {
  it('S9: "1 adiado · 3 notas novas · 1 tempo atualizado · 1 falha", nessa ordem', () => {
    const results: Results = [
      delayed(),
      newScore(),
      newScore(),
      newScore(),
      newTime(),
      other('failed'),
    ];

    expect(summarize(results)).toBe(
      '1 adiado · 3 notas novas · 1 tempo atualizado · 1 falha',
    );
  });

  it('S9: singular e plural: "1 nota nova" e "2 tempos atualizados"', () => {
    expect(summarize([newScore()])).toBe('1 nota nova');
    expect(summarize([newTime(), newTime()])).toBe('2 tempos atualizados');
  });

  it('S9: as notas e os tempos entram depois da categoria nova e antes de "sem IGDB"', () => {
    const results: Results = [
      delayed(),
      newDate(),
      newCover(),
      refreshed([{ kind: 'category', from: 'rpg', to: 'adventure' }]),
      newScore(),
      newTime(),
      other('no-igdb'),
      other('failed'),
    ];

    expect(summarize(results)).toBe(
      '1 adiado · 1 data nova · 1 capa nova · 1 categoria nova · 1 nota nova · 1 tempo atualizado · 1 sem IGDB · 1 falha',
    );
  });

  it('S9: jogo com nota nova e o HowLongToBeat em falha conta em "nota nova" e em "falha"', () => {
    expect(summarize([newScore([hltbDown])])).toBe('1 nota nova · 1 falha');
  });

  it('S9: jogo com duas fontes em falha conta uma vez em "falha"', () => {
    expect(summarize([refreshed([], [hltbDown, metacriticDown])])).toBe(
      '1 falha',
    );
  });

  it('S9: jogo com nota e tempo novos conta nas duas', () => {
    const both = refreshed([
      { kind: 'score', from: null, to: 93 },
      { kind: 'playtime', origin: 'hltb' },
    ]);

    expect(summarize([both])).toBe('1 nota nova · 1 tempo atualizado');
  });
});

describe('R32: jogo sem IGDB não entra na lista a atualizar', () => {
  it('R32: refreshable devolve só os jogos com IGDB, na ordem recebida', () => {
    const a = makeGame({ id: 'a', igdbId: 11 });
    const b = makeGame({ id: 'b', igdbId: null });
    const c = makeGame({ id: 'c', igdbId: 33 });
    const d = makeGame({ id: 'd', igdbId: null });

    expect(refreshable([a, b, c, d]).map((game) => game.id)).toEqual([
      'a',
      'c',
    ]);
    expect(refreshable([b, d])).toEqual([]);
    expect(refreshable([])).toEqual([]);
  });
});
