import type { ReactNode } from 'react';
import { Link } from 'react-router';

interface TextLinkProps {
  /** Route of the app (react-router path). */
  to: string;
  children: ReactNode;
}

/** In-app navigation link styled as text, with a visible focus ring. */
export function TextLink({ to, children }: TextLinkProps): React.JSX.Element {
  return (
    <Link
      to={to}
      className="self-start rounded-md text-sm font-semibold text-accent underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {children}
    </Link>
  );
}
