/**
 * What the two sites read as pages have in common (F06 S2 to S4): who the
 * function says it is, the deadline, and the order of a lookup.
 */

/** The requests name the app, never a browser (nota-tempo/TD-02). */
export const USER_AGENT = 'SavePoint/0.1 (personal game backlog app)';

/** For everything a site is asked in one lookup, the search by name included (spec 4.4). */
export const SITE_TIMEOUT_MS = 10_000;

/** The game to look for on a site. */
export interface SiteTarget<Id> {
  /** The stored identification of its page. */
  readonly saved: Id | null;
  /** The IGDB name, `null` when IGDB did not answer. */
  readonly name: string | null;
  /** The years of every release on IGDB. */
  readonly years: readonly number[];
}

export type SiteFailure = 'source-down' | 'not-found';

/** One page or search: `not-found` when there is none for the game. */
export type PageResult<T> =
  { ok: true; value: T } | { ok: false; reason: SiteFailure };

/** The status of the site in the answer (spec 4.3). */
type SiteResult<T> =
  | { status: 'ok'; data: T }
  | { status: 'none' }
  | { status: 'failed'; reason: SiteFailure };

const NO_PAGE = { ok: false, reason: 'not-found' } as const;

/**
 * Opens the stored page; without one, or when it no longer exists, looks for
 * the game by name and year (R37, S4). Without a year no page can be accepted,
 * so the site is not asked.
 */
export async function lookUp<Id, T>(
  target: SiteTarget<Id>,
  site: {
    readonly open: (saved: Id) => Promise<PageResult<T>>;
    readonly find: (
      name: string,
      years: readonly number[],
    ) => Promise<PageResult<T>>;
  },
): Promise<SiteResult<T>> {
  const { saved, name, years } = target;
  let found: PageResult<T> = saved === null ? NO_PAGE : await site.open(saved);
  const gone = !found.ok && found.reason === 'not-found';
  if (gone && name !== null && years.length > 0) {
    found = await site.find(name, years);
  }
  if (found.ok) return { status: 'ok', data: found.value };
  return found.reason === 'not-found' && saved === null
    ? { status: 'none' }
    : { status: 'failed', reason: found.reason };
}
