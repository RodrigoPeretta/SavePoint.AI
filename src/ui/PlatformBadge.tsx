import { PLATFORM_FILL, type PlatformFillKey } from './platform-fill';

interface PlatformBadgeProps {
  platform: PlatformFillKey;
  /** Full name of the platform, always written (S15). */
  name: string;
}

/** Badge of a platform: its name in white on the platform's color (S14). */
export function PlatformBadge({
  platform,
  name,
}: PlatformBadgeProps): React.JSX.Element {
  return (
    <span
      className={`inline-flex items-center rounded-sm px-2.25 py-0.75 text-xs font-semibold whitespace-nowrap ${PLATFORM_FILL[platform]}`}
    >
      {name}
    </span>
  );
}
