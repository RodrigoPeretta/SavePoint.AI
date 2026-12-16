import { MONTH_ABBREVIATIONS } from '../dates.js';
import type { Result } from '../result.js';

/**
 * A release date as precision + first day of the period (architecture/TD-08,
 * spec 4.3). `date` is `YYYY-MM-DD`, or `null` when the release is TBD.
 */
export type ReleasePrecision = 'day' | 'month' | 'quarter' | 'year' | 'tbd';

export interface Release {
  readonly precision: ReleasePrecision;
  readonly date: string | null;
}

export type ReleaseRefusal = 'release-invalid';

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

interface DateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

function parts(date: string): DateParts | null {
  const match = ISO_DATE.exec(date);
  if (match === null) return null;
  const [year, month, day] = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
  ];
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function aligned(precision: ReleasePrecision, date: DateParts): boolean {
  switch (precision) {
    case 'day':
      return true;
    case 'month':
      return date.day === 1;
    case 'quarter':
      return date.day === 1 && (date.month - 1) % 3 === 0;
    case 'year':
      return date.day === 1 && date.month === 1;
    case 'tbd':
      return false;
  }
}

/**
 * Accepts a release whose date is a real date at the start of its period
 * (month on day 1; quarter on 1 Jan/Apr/Jul/Oct; year on 1 Jan) and whose TBD
 * has no date.
 */
export function validateRelease(
  release: Readonly<Release>,
): Result<Release, ReleaseRefusal> {
  if (release.precision === 'tbd') {
    return release.date === null
      ? { ok: true, value: { precision: 'tbd', date: null } }
      : { ok: false, reason: 'release-invalid' };
  }
  const date = release.date === null ? null : parts(release.date);
  if (date === null || !aligned(release.precision, date)) {
    return { ok: false, reason: 'release-invalid' };
  }
  return {
    ok: true,
    value: { precision: release.precision, date: release.date },
  };
}

/** Whether two releases are the same date with the same precision. */
export function sameRelease(
  a: Readonly<Release>,
  b: Readonly<Release>,
): boolean {
  return a.precision === b.precision && a.date === b.date;
}

/** The year of the release period, or `null` when TBD. */
export function releaseYear(release: Readonly<Release>): number | null {
  if (release.precision === 'tbd' || release.date === null) return null;
  return Number(release.date.slice(0, 4));
}

/** The release as shown on screen (spec 4.3): `15/03/2026`, `mar/2026`, `T3 2026`, `2026`, `TBD`. */
export function formatRelease(release: Readonly<Release>): string {
  const date = release.date === null ? null : parts(release.date);
  if (release.precision === 'tbd' || date === null) return 'TBD';
  const year = String(date.year);
  switch (release.precision) {
    case 'day':
      return `${String(date.day).padStart(2, '0')}/${String(date.month).padStart(2, '0')}/${year}`;
    case 'month':
      return `${MONTH_ABBREVIATIONS[date.month - 1] ?? ''}/${year}`;
    case 'quarter':
      return `T${String(Math.floor((date.month - 1) / 3) + 1)} ${year}`;
    case 'year':
      return year;
  }
}

/** The first day of quarter `quarter` (1 to 4) of `year`, as `YYYY-MM-DD`. */
export function quarterStart(year: number, quarter: number): string {
  const month = String((quarter - 1) * 3 + 1).padStart(2, '0');
  return `${String(year)}-${month}-01`;
}

export const RELEASE_YEAR_MIN = 1970;
/** How many years after the current one a typed release year may be (S10). */
export const RELEASE_YEAR_AHEAD = 10;

/** What the manual form holds for the release (S10), as typed. */
export interface ReleaseFields {
  /** `YYYY-MM-DD` of a date input (precision day). */
  readonly date: string;
  /** Month 1 to 12 (precision month). */
  readonly month: string;
  /** Quarter 1 to 4 (precision quarter). */
  readonly quarter: string;
  /** Four-digit year (precisions month, quarter and year). */
  readonly year: string;
}

export type ReleaseFieldsRefusal =
  'release-required' | 'release-year-out-of-range';

function typedYear(text: string): number | null {
  return /^\d{4}$/.test(text.trim()) ? Number(text.trim()) : null;
}

/**
 * S10: the release typed on the manual form. A missing kind or an incomplete
 * value is `release-required`; a year outside 1970 to the current year + 10 is
 * `release-year-out-of-range`.
 */
export function releaseFromFields(
  precision: ReleasePrecision | null,
  fields: Readonly<ReleaseFields>,
  today: string,
): Result<Release, ReleaseFieldsRefusal> {
  if (precision === null) return { ok: false, reason: 'release-required' };
  if (precision === 'tbd')
    return { ok: true, value: { precision, date: null } };
  const year =
    precision === 'day'
      ? typedYear(fields.date.slice(0, 4))
      : typedYear(fields.year);
  if (year === null) return { ok: false, reason: 'release-required' };
  const max = Number(today.slice(0, 4)) + RELEASE_YEAR_AHEAD;
  if (year < RELEASE_YEAR_MIN || year > max) {
    return { ok: false, reason: 'release-year-out-of-range' };
  }
  let date: string | null = null;
  if (precision === 'day') date = fields.date;
  if (precision === 'year') date = `${String(year)}-01-01`;
  if (precision === 'month') {
    const month = Number(fields.month);
    if (Number.isInteger(month) && month >= 1 && month <= 12) {
      date = `${String(year)}-${String(month).padStart(2, '0')}-01`;
    }
  }
  if (precision === 'quarter') {
    const quarter = Number(fields.quarter);
    if (Number.isInteger(quarter) && quarter >= 1 && quarter <= 4) {
      date = quarterStart(year, quarter);
    }
  }
  if (date === null) return { ok: false, reason: 'release-required' };
  const valid = validateRelease({ precision, date });
  return valid.ok ? valid : { ok: false, reason: 'release-required' };
}
