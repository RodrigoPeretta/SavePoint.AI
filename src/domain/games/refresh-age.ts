import { localDateOf } from '../dates.js';

const DAY_MS = 86_400_000;

/**
 * S7: the calendar days, in the device time zone, from the day of `instant` to
 * `today` (`YYYY-MM-DD`); `null` when the game was never refreshed.
 */
export function daysSince(
  instant: string | null,
  today: string,
): number | null {
  if (instant === null) return null;
  // Both are calendar dates read as UTC midnights, so no day has 23 or 25 hours.
  return Math.round(
    (Date.parse(today) - Date.parse(localDateOf(instant))) / DAY_MS,
  );
}
