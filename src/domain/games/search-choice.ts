import {
  PLATFORM_CATALOG,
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

/** S7: the release on the chosen platform, or TBD when the result has none for it. */
export function releaseOnPlatform(
  releases: Readonly<Record<string, Release>>,
  platform: PlatformKey | null,
): Release {
  if (platform === null) return TBD;
  return releases[platform] ?? releases[igdbAlias(platform)] ?? TBD;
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
