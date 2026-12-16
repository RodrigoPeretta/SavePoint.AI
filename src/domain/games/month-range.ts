import type { Result } from '../result.js';

/** First month a completion or abandonment may have (R20, R22). */
const FIRST_MONTH = '1970-01';

/**
 * R20, R22: a month typed as `YYYY-MM`, between jan/1970 and the current month
 * of the device (`today` from `localToday()`), as the stored `YYYY-MM-01`.
 */
export function monthInRange(
  month: string,
  today: string,
): Result<string, 'month-out-of-range'> {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  const number = match === null ? 0 : Number(match[2]);
  if (
    match === null ||
    number < 1 ||
    number > 12 ||
    month < FIRST_MONTH ||
    month > today.slice(0, 7)
  ) {
    return { ok: false, reason: 'month-out-of-range' };
  }
  return { ok: true, value: `${month}-01` };
}
