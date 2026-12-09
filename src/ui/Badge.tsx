import type { ReactNode } from 'react';

type BadgeTone =
  | 'neutral'
  | 'success'
  | 'warning'
  | 'error'
  | 'switch'
  | 'switch2'
  | 'ps5'
  | 'pc'
  | '3ds';

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'border-border text-text-muted',
  success: 'border-success text-success',
  warning: 'border-warning text-warning',
  error: 'border-error text-error',
  switch: 'border-platform-switch text-platform-switch',
  switch2: 'border-platform-switch2 text-platform-switch2',
  ps5: 'border-platform-ps5 text-platform-ps5',
  pc: 'border-platform-pc text-platform-pc',
  '3ds': 'border-platform-3ds text-platform-3ds',
};

/** Small label: state (success, warning, error) or platform color. */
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
