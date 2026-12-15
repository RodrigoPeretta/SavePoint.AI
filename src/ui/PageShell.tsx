import type { ReactNode } from 'react';

interface PageShellProps {
  /** Text of the page heading, or the full logo on the entry screen (S12). */
  title: ReactNode;
  children: ReactNode;
  /** Action at the right of the title: the settings gear or "Voltar". */
  headerAction?: ReactNode;
}

/**
 * Page frame: header with the title (and an optional action) and the content
 * area. The bottom navigation belongs to the tabs layout route, not here.
 */
export function PageShell({
  title,
  children,
  headerAction,
}: PageShellProps): React.JSX.Element {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col">
      <header className="flex items-center justify-between gap-4 px-4 pt-6 pb-4">
        <h1 className="min-w-0 flex-1 font-display text-3xl font-bold tracking-tight text-text">
          {title}
        </h1>
        {headerAction}
      </header>
      <main className="flex flex-1 flex-col gap-4 px-4 pb-6">{children}</main>
    </div>
  );
}
