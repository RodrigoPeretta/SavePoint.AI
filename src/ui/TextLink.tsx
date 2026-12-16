import type { ReactNode } from 'react';
import { Link } from 'react-router';

interface TextLinkProps {
  /** Route of the app (react-router path). */
  to: string;
  /** Runs before the navigation (e.g. closes the dialog the link is in). */
  onClick?: () => void;
  children: ReactNode;
}

/** In-app navigation link styled as text, with a visible focus ring. */
export function TextLink({
  to,
  onClick,
  children,
}: TextLinkProps): React.JSX.Element {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="self-start rounded-md text-sm font-semibold text-accent underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {children}
    </Link>
  );
}
