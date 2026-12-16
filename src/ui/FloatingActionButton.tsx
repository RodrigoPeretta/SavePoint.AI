import type { ReactNode } from 'react';
import { Link } from 'react-router';

interface FloatingActionButtonProps {
  /** Route the button opens. */
  to: string;
  /** Accessible name (the button shows only the icon). */
  label: string;
  /** Router state passed along (for example, the screen to go back to). */
  state?: unknown;
  children: ReactNode;
}

/**
 * Round floating action, above the bottom navigation (never over it, S24),
 * phone layout only. It navigates, so it is a link.
 */
export function FloatingActionButton({
  to,
  label,
  state,
  children,
}: FloatingActionButtonProps): React.JSX.Element {
  return (
    <Link
      to={to}
      state={state}
      aria-label={label}
      className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-text-inverse shadow-card transition-colors hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:hidden"
    >
      {children}
    </Link>
  );
}
