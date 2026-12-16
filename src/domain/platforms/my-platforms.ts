import type { Result } from '../result.js';
import { PLATFORM_CATALOG, type PlatformKey } from './catalog.js';

/**
 * Minhas plataformas: the platforms the account plays on (R4, R5, R6). The
 * account stores the selected keys, or `null` when it never chose (then the
 * default applies). Every function is pure and returns a new array, always in
 * catalog order.
 */

/** R4: the selection of an account that never chose, in catalog order. */
export const DEFAULT_MY_PLATFORMS: readonly PlatformKey[] = [
  'switch',
  'switch2',
  'ps5',
  'pc',
  '3ds',
];

/**
 * The selection to use: the default when nothing was stored (R4); unknown keys
 * (a platform taken out of the catalog) are ignored; always in catalog order.
 */
export function resolveMyPlatforms(
  stored: readonly string[] | null,
): PlatformKey[] {
  const selected = new Set<string>(stored ?? DEFAULT_MY_PLATFORMS);
  return PLATFORM_CATALOG.filter((platform) => selected.has(platform.key)).map(
    (platform) => platform.key,
  );
}

export type ToggleRefusal = 'last-platform';

/**
 * Turns one platform on or off. Turning off the only platform left is refused
 * with `'last-platform'` (R6): Minhas plataformas is never empty.
 */
export function togglePlatform(
  current: readonly PlatformKey[],
  key: PlatformKey,
  on: boolean,
): Result<PlatformKey[], ToggleRefusal> {
  const next = on
    ? [...current.filter((item) => item !== key), key]
    : current.filter((item) => item !== key);
  if (next.length === 0) return { ok: false, reason: 'last-platform' };
  return { ok: true, value: resolveMyPlatforms(next) };
}

/**
 * Platforms offered when adding a new game (R5): only Minhas plataformas, so a
 * removed platform is no longer offered. Games already saved on it are not
 * touched (they keep their key).
 */
export function platformsForNewGame(
  stored: readonly string[] | null,
): PlatformKey[] {
  return resolveMyPlatforms(stored);
}
