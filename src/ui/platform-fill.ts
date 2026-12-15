/** Platform keys of the catalog (same literals as src/domain/platforms/catalog.ts). */
export type PlatformFillKey =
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

/**
 * Solid background of each platform with its white text, shared by the badge and
 * the filter chips (layout-visual/TD-03, S14, S16).
 */
export const PLATFORM_FILL: Record<PlatformFillKey, string> = {
  switch: 'bg-platform-switch text-platform-text',
  switch2: 'bg-platform-switch2 text-platform-text',
  ps5: 'bg-platform-ps5 text-platform-text',
  ps4: 'bg-platform-ps4 text-platform-text',
  'xbox-series': 'bg-platform-xbox-series text-platform-text',
  'xbox-one': 'bg-platform-xbox-one text-platform-text',
  pc: 'bg-platform-pc text-platform-text',
  'steam-deck': 'bg-platform-steam-deck text-platform-text',
  '3ds': 'bg-platform-3ds text-platform-text',
  mobile: 'bg-platform-mobile text-platform-text',
};
