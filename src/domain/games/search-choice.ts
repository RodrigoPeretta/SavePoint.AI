import {
  PLATFORM_CATALOG,
  isPlatformKey,
  platformKeyFromIgdb,
  type PlatformKey,
} from '../platforms/catalog.js';
import { isGenreKey, type GenreKey } from './genres.js';
import type { Release } from './release.js';

/**
 * Defaults of the form opened from an IGDB result (S7, R11). A result lists the
 * catalog keys IGDB reported; a key IGDB cannot tell apart (Steam Deck, read
 * back as PC) borrows the data of the key it searches as.
 */

const TBD: Release = { precision: 'tbd', date: null };

/** The catalog key whose IGDB data stands for `key` (Steam Deck -> PC). */
function igdbAlias(key: PlatformKey): PlatformKey {
  const id = PLATFORM_CATALOG.find((item) => item.key === key)?.igdbIds[0];
  return (id === undefined ? null : platformKeyFromIgdb(id)) ?? key;
}

/** A release as a source gives it, with where it came from (R27). */
export interface SourceRelease extends Release {
  readonly origin: string;
}

/** The source's data for the platform, borrowed from its alias when it has none. */
export function onPlatform<T>(
  data: Readonly<Record<string, T>>,
  platform: string,
): T | undefined {
  return (
    data[platform] ??
    (isPlatformKey(platform) ? data[igdbAlias(platform)] : undefined)
  );
}

/** The source's release on the platform, or `null` when it has no record for it. */
export function sourceRelease(
  releases: Readonly<Record<string, SourceRelease>>,
  platform: string,
): { readonly release: Release; readonly origin: string } | null {
  const found = onPlatform(releases, platform);
  if (found === undefined) return null;
  const { precision, date, origin } = found;
  return { release: { precision, date }, origin };
}

/** The release of each origin, per platform key. */
export type ReleasesByOrigin = Readonly<
  Record<string, Readonly<Record<string, Release>>>
>;

/** The release the source has now for one origin on the platform, or `null` (R28). */
export function releaseOfOrigin(
  byOrigin: ReleasesByOrigin,
  platform: string,
  origin: string | null,
): Release | null {
  if (origin === null) return null;
  return onPlatform(byOrigin, platform)?.[origin] ?? null;
}

/** S7: the release on the chosen platform, or TBD without origin when the result has none for it. */
export function releaseOnPlatform(
  releases: Readonly<Record<string, SourceRelease>>,
  platform: string | null,
): { readonly release: Release; readonly origin: string | null } {
  const found = platform === null ? null : sourceRelease(releases, platform);
  return found ?? { release: TBD, origin: null };
}

/**
 * S7: the platform filled in: the search filter; without one, the first of
 * Minhas plataformas the game exists on; otherwise none.
 */
export function initialPlatform(
  myPlatforms: readonly PlatformKey[],
  filter: PlatformKey | null,
  gamePlatforms: readonly string[],
): PlatformKey | null {
  if (filter !== null && myPlatforms.includes(filter)) return filter;
  const available = new Set(gamePlatforms);
  return (
    myPlatforms.find(
      (key) => available.has(key) || available.has(igdbAlias(key)),
    ) ?? null
  );
}

/** R11 on a search result, whose genres are already catalog keys in IGDB order. */
export function suggestedGenre(genres: readonly string[]): GenreKey | null {
  return genres.find((key) => isGenreKey(key)) ?? null;
}
