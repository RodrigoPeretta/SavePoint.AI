import type { Result } from '../result.js';
import { isMetacriticSlug } from './source-match.js';

/**
 * The page of a game on Metacritic and on HowLongToBeat: read from a link
 * pasted in "Editar" (R38) and written as the exact link (S13).
 */

type ParsedLink<T> = Result<T | null, 'link-invalid'>;

const INVALID = { ok: false, reason: 'link-invalid' } as const;

/** The largest value of the `hltb_id` column (`integer`). */
const HLTB_ID_MAX = 2_147_483_647;

/** The part after `/game/` of an `https://` link to one of `hosts`, or `null`. */
function gamePath(link: string, hosts: readonly string[]): string | null {
  if (!URL.canParse(link)) return null;
  const url = new URL(link);
  if (url.protocol !== 'https:' || !hosts.includes(url.host)) return null;
  return /^\/game\/([^/]+)(?:\/|$)/.exec(url.pathname)?.[1] ?? null;
}

/** R38: the address of the page, `null` for an empty text. */
export function parseMetacriticLink(text: string): ParsedLink<string> {
  const link = text.trim();
  if (link === '') return { ok: true, value: null };
  const slug = gamePath(link, ['www.metacritic.com', 'metacritic.com']);
  return slug !== null && isMetacriticSlug(slug)
    ? { ok: true, value: slug }
    : INVALID;
}

/** R38: the id of the page, `null` for an empty text. */
export function parseHltbLink(text: string): ParsedLink<number> {
  const link = text.trim();
  if (link === '') return { ok: true, value: null };
  const id = gamePath(link, ['howlongtobeat.com', 'www.howlongtobeat.com']);
  return id !== null && /^[1-9]\d*$/.test(id) && Number(id) <= HLTB_ID_MAX
    ? { ok: true, value: Number(id) }
    : INVALID;
}

export function metacriticUrl(slug: string): string {
  return `https://www.metacritic.com/game/${slug}/`;
}

export function hltbUrl(id: number): string {
  return `https://howlongtobeat.com/game/${String(id)}`;
}
