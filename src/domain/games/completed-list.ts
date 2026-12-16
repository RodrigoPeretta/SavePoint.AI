import { yearOf } from '../dates.js';
import { PLATFORM_CATALOG } from '../platforms/catalog.js';
import type { Completion, GameState } from './game.js';

/**
 * The Zerados list (F10): one line per completion, whatever the game's status
 * is now (R33), so it reads `completions` and never `backlogStatus`.
 */

/** `null` = every year, every platform. */
export interface CompletedFilters {
  readonly year: number | null;
  readonly platform: string | null;
}

export interface CompletedEntry {
  readonly game: GameState;
  readonly completion: Completion;
}

interface CompletedMonth {
  /** First day of the month, `YYYY-MM-01`. */
  readonly month: string;
  readonly entries: readonly CompletedEntry[];
}

interface CompletedList {
  readonly count: number;
  /** One decimal, half up; `null` when no completion has a rating (R34). */
  readonly averageRating: number | null;
  readonly months: readonly CompletedMonth[];
}

/** S1: the current year and every year with a completion, newest first. */
export function completionYears(
  games: readonly GameState[],
  currentYear: number,
): readonly number[] {
  const years = games.flatMap((game) =>
    game.completions.map((completion) => yearOf(completion.completedMonth)),
  );
  return [...new Set([currentYear, ...years])].toSorted((a, b) => b - a);
}

/**
 * S2: the platforms with a completion in any year, in catalog order; the ones
 * out of the catalog come last, in alphabetical order.
 */
export function completionPlatforms(
  games: readonly GameState[],
): readonly string[] {
  const used = new Set(
    games
      .filter((game) => game.completions.length > 0)
      .map((game) => game.platform),
  );
  const catalog: readonly string[] = PLATFORM_CATALOG.map(({ key }) => key);
  const known = catalog.filter((key) => used.has(key));
  const others = [...used].filter((key) => !catalog.includes(key));
  return [...known, ...others.toSorted()];
}

/** R34: a rating of 0 counts; adding up before dividing keeps the half exact. */
function averageRating(entries: readonly CompletedEntry[]): number | null {
  const ratings = entries
    .map((entry) => entry.completion.rating)
    .filter((rating) => rating !== null);
  if (ratings.length === 0) return null;
  const sum = ratings.reduce((total, rating) => total + rating, 0);
  return Math.round((sum * 10) / ratings.length) / 10;
}

/** S3: newest month first; in a month, the last recorded first (ties by id). */
function newestFirst(
  { completion: a }: CompletedEntry,
  { completion: b }: CompletedEntry,
): number {
  if (a.completedMonth !== b.completedMonth) {
    return a.completedMonth < b.completedMonth ? 1 : -1;
  }
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
  return a.id < b.id ? 1 : -1;
}

/** R33, R34: the completions of the year and platform, by month, with total and average. */
export function completedList(
  games: readonly GameState[],
  { year, platform }: CompletedFilters,
): CompletedList {
  const entries = games
    .filter((game) => platform === null || game.platform === platform)
    .flatMap((game) =>
      game.completions.map((completion) => ({ game, completion })),
    )
    .filter(
      ({ completion }) =>
        year === null || yearOf(completion.completedMonth) === year,
    )
    .toSorted(newestFirst);
  const byMonth = new Map<string, CompletedEntry[]>();
  for (const entry of entries) {
    const month = entry.completion.completedMonth;
    const group = byMonth.get(month);
    if (group === undefined) byMonth.set(month, [entry]);
    else group.push(entry);
  }
  return {
    count: entries.length,
    averageRating: averageRating(entries),
    months: [...byMonth].map(([month, monthEntries]) => ({
      month,
      entries: monthEntries,
    })),
  };
}
