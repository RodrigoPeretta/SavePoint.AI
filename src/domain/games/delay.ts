import { localDateOf } from '../dates.js';
import type { GameState, ReleaseHistoryEntry } from './game.js';
import type { Release, ReleasePrecision } from './release.js';

/**
 * Delays and "Lançado" (R14, R15, R28; atualizar/TD-01): the counter is always
 * computed from the release history, never stored. `today` and `recordedOn`
 * are dates of the device time zone.
 */

/** From the most exact to the vaguest. */
const VAGUENESS: readonly ReleasePrecision[] = [
  'day',
  'month',
  'quarter',
  'year',
  'tbd',
];

const MONTHS_IN: Record<'month' | 'quarter' | 'year', number> = {
  month: 1,
  quarter: 3,
  year: 12,
};

/** Origin of a date saved before origins were recorded, or kept across a platform change. */
export const UNKNOWN_ORIGIN = 'unknown';

/** The last day the release may happen, as `YYYY-MM-DD`; `null` when TBD. */
export function lastPossibleDay(release: Readonly<Release>): string | null {
  if (release.precision === 'tbd' || release.date === null) return null;
  if (release.precision === 'day') return release.date;
  const year = Number(release.date.slice(0, 4));
  const month = Number(release.date.slice(5, 7));
  // Day 0 of the month after the period is the last day of the period.
  return new Date(Date.UTC(year, month - 1 + MONTHS_IN[release.precision], 0))
    .toISOString()
    .slice(0, 10);
}

/** R15: released when the last possible day is today or before; TBD never is. */
export function isReleased(release: Readonly<Release>, today: string): boolean {
  const last = lastPossibleDay(release);
  return last !== null && last <= today;
}

/**
 * R14: a change delays the game when its last possible day moves later or the
 * date gets vaguer, unless by the new date the game had already been released
 * on the day of the change. Leaving TBD never is a delay. The origin of the
 * dates is not looked at here (R28 is `sameOrigin`).
 */
export function isDelay(
  previous: Readonly<Release>,
  next: Readonly<Release>,
  recordedOn: string,
): boolean {
  const before = lastPossibleDay(previous);
  if (before === null || isReleased(next, recordedOn)) return false;
  const after = lastPossibleDay(next);
  return (
    after === null ||
    after > before ||
    VAGUENESS.indexOf(next.precision) > VAGUENESS.indexOf(previous.precision)
  );
}

/**
 * R28: whether the new IGDB date is comparable with the current one: same
 * region and same kind of release, or a current date typed by hand (`null`).
 * An unrecorded origin is comparable with none.
 */
export function sameOrigin(previous: string | null, next: string): boolean {
  if (previous === null) return true;
  return previous !== UNKNOWN_ORIGIN && previous === next;
}

/**
 * R28: the mark of a new IGDB date, `true` when it may count as a delay (R14
 * still compares the two dates shown). When the origin changed, it may only if
 * the previous origin was delayed too: `previousOriginNow` is its release in
 * the same answer, or `null` when it has none.
 */
export function mayCountAsDelay(
  current: { readonly release: Release; readonly origin: string | null },
  nextOrigin: string,
  previousOriginNow: Readonly<Release> | null,
  today: string,
): boolean {
  if (sameOrigin(current.origin, nextOrigin)) return true;
  return (
    previousOriginNow !== null &&
    isDelay(current.release, previousOriginNow, today)
  );
}

/**
 * The entries of a history (oldest first) that were a delay (R14): the first
 * one is the registration and never is; the others need their own mark (R28,
 * R29) and R14 against the entry before them.
 */
export function delayedEntries(
  history: readonly Readonly<ReleaseHistoryEntry>[],
): ReleaseHistoryEntry[] {
  return history.filter((entry, index) => {
    const previous = index === 0 ? undefined : history[index - 1];
    return (
      previous !== undefined &&
      entry.countsAsDelay &&
      isDelay(previous.release, entry.release, localDateOf(entry.recordedAt))
    );
  });
}

/** R14: how many times the game was delayed. */
export function delayCount(
  history: readonly Readonly<ReleaseHistoryEntry>[],
): number {
  return delayedEntries(history).length;
}

export type ReleaseBadge =
  | { readonly kind: 'delayed'; readonly count: number }
  | { readonly kind: 'released' };

/** S10: "Lançado" from the release on (R15); before it, "Adiado (n×)" (R14); or nothing. */
export function releaseBadge(
  game: Readonly<Pick<GameState, 'release' | 'releaseHistory'>>,
  today: string,
): ReleaseBadge | null {
  if (isReleased(game.release, today)) return { kind: 'released' };
  const count = delayCount(game.releaseHistory);
  return count > 0 ? { kind: 'delayed', count } : null;
}
