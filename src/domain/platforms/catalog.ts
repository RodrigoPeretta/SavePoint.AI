/**
 * Fixed platform catalog (estrutura-app/TD-01): stable key, display name and the
 * IGDB platform ids a search on that key is restricted to, in the order every
 * screen shows them. The account stores only the selection of keys; the accent
 * color of each key is a token of `src/ui/theme.css`.
 *
 * IGDB does not tell the Steam Deck apart from PC, so `steam-deck` searches as
 * PC (id 6); `mobile` searches as Android (34) and iOS (39).
 */
export type PlatformKey =
  | 'switch'
  | 'switch2'
  | 'ps5'
  | 'ps4'
  | 'xbox-series'
  | 'xbox-one'
  | 'pc'
  | 'steam-deck'
  | '3ds'
  | 'mobile';

export interface Platform {
  readonly key: PlatformKey;
  readonly name: string;
  readonly igdbIds: readonly number[];
}

export const PLATFORM_CATALOG: readonly Platform[] = [
  { key: 'switch', name: 'Switch', igdbIds: [130] },
  { key: 'switch2', name: 'Switch 2', igdbIds: [508] },
  { key: 'ps5', name: 'PS5', igdbIds: [167] },
  { key: 'ps4', name: 'PS4', igdbIds: [48] },
  { key: 'xbox-series', name: 'Xbox Series', igdbIds: [169] },
  { key: 'xbox-one', name: 'Xbox One', igdbIds: [49] },
  { key: 'pc', name: 'PC', igdbIds: [6] },
  { key: 'steam-deck', name: 'Steam Deck', igdbIds: [6] },
  { key: '3ds', name: '3DS', igdbIds: [37] },
  { key: 'mobile', name: 'Celular', igdbIds: [34, 39] },
];

/** True when `value` is a key of the catalog. */
export function isPlatformKey(value: string): value is PlatformKey {
  return PLATFORM_CATALOG.some((platform) => platform.key === value);
}

/** The catalog entry of a key. */
export function platformByKey(key: PlatformKey): Platform {
  const platform = PLATFORM_CATALOG.find((item) => item.key === key);
  if (platform === undefined) throw new Error(`unknown platform ${key}`);
  return platform;
}

/** The name of a stored platform; one the catalog no longer has shows as stored. */
export function platformName(platform: string): string {
  return isPlatformKey(platform) ? platformByKey(platform).name : platform;
}

/**
 * The catalog keys an IGDB platform id stands for, when reading IGDB data back.
 * An IGDB id maps to the first catalog key that lists it, so PC (id 6) comes
 * back as `pc`, never as `steam-deck`: a game on PC is not assumed to be
 * verified for the Deck.
 */
export function platformKeyFromIgdb(igdbId: number): PlatformKey | null {
  return (
    PLATFORM_CATALOG.find((platform) => platform.igdbIds.includes(igdbId))
      ?.key ?? null
  );
}
