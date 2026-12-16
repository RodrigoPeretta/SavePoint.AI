import type { ReactNode } from 'react';

type BadgeTone = 'neutral' | 'success' | 'warning' | 'error';

interface BadgeProps {
  tone?: BadgeTone;
  /** Filled instead of outlined: the state that has to stand out. */
  solid?: boolean;
  children: ReactNode;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'border-border text-text-muted',
  success: 'border-success text-success',
  warning: 'border-warning text-warning',
  error: 'border-error text-error',
};

const SOLID_CLASSES: Record<BadgeTone, string> = {
  neutral: 'border-border bg-surface-raised text-text',
  success: 'border-success bg-success text-text-inverse',
  warning: 'border-warning bg-warning text-text-inverse',
  error: 'border-error bg-error text-text-inverse',
};

/** Small label: state (success, warning, error). Platforms use PlatformBadge. */
export function Badge({
  tone = 'neutral',
  solid = false,
  children,
}: BadgeProps): React.JSX.Element {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${solid ? SOLID_CLASSES[tone] : TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}
