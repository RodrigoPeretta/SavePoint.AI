import type { ReactNode } from 'react';

type MessageTone = 'info' | 'error' | 'offline';

interface MessageProps {
  tone?: MessageTone;
  children: ReactNode;
}

const TONE_CLASSES: Record<MessageTone, string> = {
  info: 'border-accent text-text',
  error: 'border-error text-error',
  offline: 'border-warning text-warning',
};

/** Inline message: information, error or "no connection". Errors are announced. */
export function Message({
  tone = 'info',
  children,
}: MessageProps): React.JSX.Element {
  return (
    <div
      role={tone === 'info' ? 'status' : 'alert'}
      className={`rounded-md border-l-4 bg-surface px-4 py-3 text-sm ${TONE_CLASSES[tone]}`}
    >
      {children}
    </div>
  );
}
