/**
 * "Today" and "this year" in the device time zone (guideline G8,
 * architecture/TD-08). Every rule that needs the local date goes through these.
 */

/** Today in the device time zone, as `YYYY-MM-DD`. */
export function localToday(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${String(now.getFullYear())}-${month}-${day}`;
}

/** The current year in the device time zone. */
export function localYear(): number {
  return new Date().getFullYear();
}

/** The year of a `YYYY-MM-DD` date. */
export function yearOf(date: string): number {
  return Number(date.slice(0, 4));
}
