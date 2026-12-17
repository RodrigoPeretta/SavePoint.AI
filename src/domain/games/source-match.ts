import { normalizeTitle } from './duplicate.js';

/**
 * R37: whether a page of Metacritic or HowLongToBeat is the game, by its IGDB
 * name and release years, and the Metacritic address made from the name.
 */

const METACRITIC_SLUG = /^[a-z0-9!-]{1,200}$/;

/** True for the address of a game page on Metacritic (the `hades` of `/game/hades/`). */
export function isMetacriticSlug(text: string): boolean {
  return METACRITIC_SLUG.test(text);
}

/** Only letters and digits, without case or accents. */
function nameKey(name: string): string {
  return normalizeTitle(name).replace(/[^\p{L}\p{N}]/gu, '');
}

/** R37: the same name without case, accents, spaces or punctuation. */
export function sameName(a: string, b: string): boolean {
  const key = nameKey(a);
  return key !== '' && key === nameKey(b);
}

/** A page a site offers for a name. */
interface SourceCandidate {
  readonly name: string;
  /** `null` when the site does not say it. */
  readonly year: number | null;
}

/** The furthest a page's year may be from a release year of the game. */
const YEAR_TOLERANCE = 1;

/**
 * R37: the candidate with the same name and the closest year, at most 1 from
 * any release year; `null` without one, with a tie or without a year to compare.
 */
export function pickByNameAndYear<T extends SourceCandidate>(
  name: string,
  years: readonly number[],
  candidates: readonly T[],
): T | null {
  const accepted = candidates.flatMap((candidate) => {
    const { year } = candidate;
    if (year === null || !sameName(name, candidate.name)) return [];
    const distance = Math.min(...years.map((other) => Math.abs(other - year)));
    return distance <= YEAR_TOLERANCE ? [{ candidate, distance }] : [];
  });
  const closest = Math.min(...accepted.map(({ distance }) => distance));
  const best = accepted.filter(({ distance }) => distance === closest);
  return best.length === 1 ? (best[0]?.candidate ?? null) : null;
}

/** R37: the address Metacritic gives a name, or `null` without a latin letter or digit. */
export function metacriticSlug(name: string): string | null {
  const slug = normalizeTitle(name)
    .replace(/['’‘`]/g, '')
    .replace(/\+/g, ' plus ')
    .replace(/[^a-z0-9!]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return /[a-z0-9]/.test(slug) && isMetacriticSlug(slug) ? slug : null;
}
