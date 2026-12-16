import type { Release, ReleasePrecision } from './release.js';

/**
 * Which of the IGDB dates of a platform counts (R27, atualizar/TD-02): a fixed
 * order of regions, so the same region is always compared with itself.
 */

/** One IGDB release date of a platform, with the names IGDB gives (or `null`). */
export interface ReleaseEntry {
  readonly release: Release;
  readonly region: string | null;
  readonly status: string | null;
}

export interface PickedRelease {
  readonly release: Release;
  /** Region key, with `:early` for early access, alpha and beta. */
  readonly origin: string;
}

/** Region keys in the order of R27; an unknown name counts as `unspecified`. */
const REGIONS = [
  'brazil',
  'worldwide',
  'north_america',
  'europe',
  'australia',
  'new_zealand',
  'japan',
  'asia',
  'korea',
  'china',
  'unspecified',
] as const;

const EARLY_STATUSES = new Set(['earlyaccess', 'alpha', 'beta']);
/** Not a release: cancelled, or the servers going offline. */
const IGNORED_STATUSES = new Set(['cancelled', 'canceled', 'offline']);

const PRECISIONS: readonly ReleasePrecision[] = [
  'day',
  'month',
  'quarter',
  'year',
  'tbd',
];

/** IGDB does not document the names: no case, spaces, hyphens or underscores. */
function nameKey(name: string | null): string {
  return (name ?? '').toLowerCase().replace(/[\s_-]+/g, '');
}

const REGION_RANK = new Map(
  REGIONS.map((region, rank) => [nameKey(region), rank]),
);
const UNSPECIFIED_RANK = REGIONS.length - 1;

interface RankedEntry {
  readonly release: Release;
  readonly region: number;
  readonly early: boolean;
}

/** R27: region, then full release before early access, then precision, then the earliest. */
function byPreference(a: RankedEntry, b: RankedEntry): number {
  return (
    a.region - b.region ||
    Number(a.early) - Number(b.early) ||
    PRECISIONS.indexOf(a.release.precision) -
      PRECISIONS.indexOf(b.release.precision) ||
    (a.release.date ?? '').localeCompare(b.release.date ?? '')
  );
}

function rankedEntries(
  entries: readonly Readonly<ReleaseEntry>[],
): RankedEntry[] {
  return entries
    .filter((entry) => !IGNORED_STATUSES.has(nameKey(entry.status)))
    .map((entry) => ({
      release: entry.release,
      region: REGION_RANK.get(nameKey(entry.region)) ?? UNSPECIFIED_RANK,
      early: EARLY_STATUSES.has(nameKey(entry.status)),
    }));
}

function originOf(entry: RankedEntry): string {
  const region = REGIONS[entry.region] ?? 'unspecified';
  return entry.early ? `${region}:early` : region;
}

/**
 * R27: the release of one platform and where it came from, or `null` when no
 * entry is a release. TBD entries count only when no region has a date.
 */
export function pickRelease(
  entries: readonly Readonly<ReleaseEntry>[],
): PickedRelease | null {
  const ranked = rankedEntries(entries);
  const dated = ranked.filter((entry) => entry.release.precision !== 'tbd');
  const [best] = (dated.length > 0 ? dated : ranked).toSorted(byPreference);
  return best === undefined
    ? null
    : { release: best.release, origin: originOf(best) };
}

/**
 * The release of each origin of one platform, with the ties of R27 (TBD, the
 * vaguest, comes last): what R28 compares when the picked origin changes.
 */
export function releasesByOrigin(
  entries: readonly Readonly<ReleaseEntry>[],
): Record<string, Release> {
  const found: Record<string, Release> = {};
  for (const entry of rankedEntries(entries).toSorted(byPreference)) {
    found[originOf(entry)] ??= entry.release;
  }
  return found;
}
