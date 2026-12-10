/** Platform keys of the catalog (same literals as src/domain/platforms/catalog.ts). */
type PlatformDotKey =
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

/** Accent token of each platform; the ones the PRD gives no color share "other" (S8). */
const COLOR_CLASSES: Record<PlatformDotKey, string> = {
  switch: 'bg-platform-switch',
  switch2: 'bg-platform-switch2',
  ps5: 'bg-platform-ps5',
  ps4: 'bg-platform-other',
  'xbox-series': 'bg-platform-other',
  'xbox-one': 'bg-platform-other',
  pc: 'bg-platform-pc',
  'steam-deck': 'bg-platform-other',
  '3ds': 'bg-platform-3ds',
  mobile: 'bg-platform-other',
};

interface PlatformDotProps {
  platform: PlatformDotKey;
}

/** Round marker with the platform's accent color (color only, no logos). */
export function PlatformDot({ platform }: PlatformDotProps): React.JSX.Element {
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-3 w-3 shrink-0 rounded-full ${COLOR_CLASSES[platform]}`}
    />
  );
}
