import type { GameState } from './game.js';
import type { GameChange, RefreshFailure } from './refresh.js';

/** Summary of the Atualizar tudo (R32, S18; F06 S9). */

/** What happened to one game of the sequence. */
export type RefreshResult = {
  readonly gameId: string;
  readonly title: string;
} & (
  | {
      readonly status: 'refreshed';
      readonly changes: readonly GameChange[];
      /** The sources that failed; the others were written. */
      readonly failures: readonly RefreshFailure[];
    }
  /** The function was not reached or the write failed (F05 S6). */
  | { readonly status: 'failed'; readonly reason: 'not-saved' }
  | { readonly status: 'no-igdb' }
);

/** R32: the games an Atualizar can refresh, in the order received. */
export function refreshable<T extends Pick<GameState, 'igdbId'>>(
  games: readonly T[],
): (T & { readonly igdbId: number })[] {
  return games.filter(
    (game): game is T & { readonly igdbId: number } => game.igdbId !== null,
  );
}

type Counter =
  | 'delayed'
  | 'date'
  | 'cover'
  | 'category'
  | 'score'
  | 'playtime'
  | 'noIgdb'
  | 'failed';

/** Singular and plural of each count, in the order of the summary. */
const LABELS: readonly (readonly [Counter, string, string])[] = [
  ['delayed', 'adiado', 'adiados'],
  ['date', 'data nova', 'datas novas'],
  ['cover', 'capa nova', 'capas novas'],
  ['category', 'categoria nova', 'categorias novas'],
  ['score', 'nota nova', 'notas novas'],
  ['playtime', 'tempo atualizado', 'tempos atualizados'],
  ['noIgdb', 'sem IGDB', 'sem IGDB'],
  ['failed', 'falha', 'falhas'],
];

function countersOf(result: RefreshResult): Counter[] {
  if (result.status === 'failed') return ['failed'];
  if (result.status === 'no-igdb') return ['noIgdb'];
  const changed = result.changes.flatMap((change): Counter[] => {
    switch (change.kind) {
      case 'release':
        return [change.delay ? 'delayed' : 'date'];
      case 'cover':
      case 'category':
      case 'score':
      case 'playtime':
        return [change.kind];
      // One only follows the release, already counted; the other is a warning.
      case 'watch-year':
      case 'source-page':
        return [];
    }
  });
  // Once for the game, however many sources failed (S9).
  return result.failures.length === 0 ? changed : [...changed, 'failed'];
}

/**
 * S18: games per kind of change, leaving out the kinds with none; "Nada mudou."
 * with nothing to count. A cancelled sequence starts by where it stopped.
 */
export function summarize(
  results: readonly RefreshResult[],
  cancelled: { readonly done: number; readonly total: number } | null = null,
): string {
  const counted = results.flatMap(countersOf);
  const parts = LABELS.flatMap(([counter, one, many]) => {
    const count = counted.filter((item) => item === counter).length;
    return count === 0 ? [] : [`${String(count)} ${count === 1 ? one : many}`];
  });
  if (cancelled !== null) {
    const { done, total } = cancelled;
    parts.unshift(`Cancelado em ${String(done)} de ${String(total)}`);
  }
  return parts.length === 0 ? 'Nada mudou.' : parts.join(' · ');
}
