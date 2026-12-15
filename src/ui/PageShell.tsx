import type { ReactNode } from 'react';
import { MAIN_CONTENT_ID } from '@/lib/main-content';

interface PageShellProps {
  /** Text of the page heading, or the full logo on the entry screen (S12). */
  title: ReactNode;
  children: ReactNode;
  /** Row above the title: "Voltar", or the logo and the settings gear. */
  top?: ReactNode;
}

/**
 * Page frame: header with the title (and an optional row above it) and the
 * content area, the page's only `<main>`. The navigations belong to the layout
 * routes, not here.
 */
export function PageShell({
  title,
  children,
  top,
}: PageShellProps): React.JSX.Element {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col">
      <header className="flex flex-col gap-3 px-4 pt-6 pb-4">
        {top}
        <h1 className="font-display text-3xl font-bold tracking-tight wrap-anywhere text-text">
          {title}
        </h1>
      </header>
      <main
        id={MAIN_CONTENT_ID}
        tabIndex={-1}
        className="flex flex-1 flex-col gap-4 px-4 pb-6 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
      >
        {children}
      </main>
    </div>
  );
}
