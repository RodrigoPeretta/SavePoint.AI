import { PlatformLogo, type PlatformLogoKey } from './PlatformLogo';

/** Solid background and accent color of each platform's badge (S14, S23). */
const TONE_CLASSES: Record<PlatformLogoKey, string> = {
  switch: 'border-platform-switch bg-platform-switch-soft text-platform-switch',
  switch2:
    'border-platform-switch2 bg-platform-switch2-soft text-platform-switch2',
  ps5: 'border-platform-ps5 bg-platform-ps5-soft text-platform-ps5',
  ps4: 'border-platform-other bg-platform-other-soft text-platform-other',
  'xbox-series':
    'border-platform-other bg-platform-other-soft text-platform-other',
  'xbox-one':
    'border-platform-other bg-platform-other-soft text-platform-other',
  pc: 'border-platform-pc bg-platform-pc-soft text-platform-pc',
  'steam-deck':
    'border-platform-other bg-platform-other-soft text-platform-other',
  '3ds': 'border-platform-3ds bg-platform-3ds-soft text-platform-3ds',
  mobile: 'border-platform-other bg-platform-other-soft text-platform-other',
};

/** Abbreviation that tells apart the platforms sharing a symbol (S15). */
const ABBREVIATIONS: Partial<Record<PlatformLogoKey, string>> = {
  switch: 'SW',
  switch2: 'SW2',
  ps5: 'PS5',
  ps4: 'PS4',
  'xbox-series': 'Series',
  'xbox-one': 'One',
};

interface PlatformBadgeProps {
  platform: PlatformLogoKey;
  /** Full name of the platform: the only text a screen reader gets. */
  name: string;
  /** Symbol and abbreviation instead of the name (S15). */
  short?: boolean;
}

function ShortText({
  platform,
  name,
}: {
  platform: PlatformLogoKey;
  name: string;
}): React.JSX.Element {
  const abbreviation = ABBREVIATIONS[platform];
  return (
    <>
      {abbreviation === undefined ? null : (
        <span aria-hidden="true">{abbreviation}</span>
      )}
      <span className="sr-only">{name}</span>
    </>
  );
}

/**
 * Badge of a platform: symbol and name, or the short form (S14, S15). The 3DS
 * has no symbol: its name is already the abbreviation, shown once in both forms.
 */
export function PlatformBadge({
  platform,
  name,
  short = false,
}: PlatformBadgeProps): React.JSX.Element {
  const hasSymbol = platform !== '3ds';
  return (
    <span
      className={`relative inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${TONE_CLASSES[platform]}`}
    >
      {hasSymbol ? <PlatformLogo platform={platform} tone="inherit" /> : null}
      {short && hasSymbol ? (
        <ShortText platform={platform} name={name} />
      ) : (
        <span>{name}</span>
      )}
    </span>
  );
}
