/**
 * "Today" and "this year" in the device time zone (guideline G8,
 * architecture/TD-08). Every rule that needs the local date goes through these.
 */

/** Month abbreviations in pt-BR, January first. */
export const MONTH_ABBREVIATIONS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
] as const;

/** Month names in pt-BR, January first. */
export const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

function isoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${String(date.getFullYear())}-${month}-${day}`;
}

/** Today in the device time zone, as `YYYY-MM-DD`. */
export function localToday(): string {
  return isoDate(new Date());
}

/** The local date (device time zone) of an instant, as `YYYY-MM-DD`. */
export function localDateOf(instant: string): string {
  return isoDate(new Date(instant));
}

/** The current year in the device time zone. */
export function localYear(): number {
  return new Date().getFullYear();
}

/** Whether a text is a real calendar date written as `YYYY-MM-DD`. */
export function isCalendarDate(text: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (match === null) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(2000, month - 1, day));
  date.setUTCFullYear(year);
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** The year of a `YYYY-MM-DD` date. */
export function yearOf(date: string): number {
  return Number(date.slice(0, 4));
}

/** The first day of the month of a `YYYY-MM-DD` date (months are stored as day 1, TD-08). */
export function monthStart(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

/** A stored month (`YYYY-MM-01`) as shown on screen: `mar/2026`. */
export function formatMonth(month: string): string {
  const index = Number(month.slice(5, 7)) - 1;
  return `${MONTH_ABBREVIATIONS[index] ?? ''}/${month.slice(0, 4)}`;
}

/** A stored month (`YYYY-MM-01`) as the title of a group: `Setembro/2024`. */
export function formatMonthTitle(month: string): string {
  const index = Number(month.slice(5, 7)) - 1;
  return `${MONTH_NAMES[index] ?? ''}/${month.slice(0, 4)}`;
}

/** A `YYYY-MM-DD` date as shown on screen: `10/12/2026`. */
export function formatDay(date: string): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
}
