/**
 * Fixed platform catalog (estrutura-app/TD-01): stable key and display name, in
 * the order every screen shows them. The account stores only the selection of
 * keys; the accent color of each key is a token of `src/ui/theme.css`. F03 adds
 * the IGDB platform id.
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
}

export const PLATFORM_CATALOG: readonly Platform[] = [
  { key: 'switch', name: 'Switch' },
  { key: 'switch2', name: 'Switch 2' },
  { key: 'ps5', name: 'PS5' },
  { key: 'ps4', name: 'PS4' },
  { key: 'xbox-series', name: 'Xbox Series' },
  { key: 'xbox-one', name: 'Xbox One' },
  { key: 'pc', name: 'PC' },
  { key: 'steam-deck', name: 'Steam Deck' },
  { key: '3ds', name: '3DS' },
  { key: 'mobile', name: 'Celular' },
];
