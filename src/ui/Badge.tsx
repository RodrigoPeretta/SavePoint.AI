import type { ReactNode } from 'react';

type BadgeTone = 'neutral' | 'success' | 'warning' | 'error';

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'border-border text-text-muted',
  success: 'border-success text-success',
  warning: 'border-warning text-warning',
  error: 'border-error text-error',
};

/** Small label: state (success, warning, error). Platforms use PlatformBadge. */
export function Badge({
  tone = 'neutral',
  children,
}: BadgeProps): React.JSX.Element {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}
