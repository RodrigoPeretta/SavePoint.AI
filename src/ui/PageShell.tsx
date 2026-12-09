import type { ReactNode } from 'react';

interface PageShellProps {
  title: string;
  children: ReactNode;
  /** Slot for the bottom navigation that arrives in F02. */
  bottomNav?: ReactNode;
}

/** Page frame: header with the title, content area and room for the bottom navigation. */
export function PageShell({
  title,
  children,
  bottomNav,
}: PageShellProps): React.JSX.Element {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col">
      <header className="px-4 pt-6 pb-4">
        <h1 className="font-display text-3xl font-bold tracking-tight text-text">
          {title}
        </h1>
      </header>
      <main className="flex flex-1 flex-col gap-4 px-4 pb-6">{children}</main>
      {bottomNav === undefined ? null : (
        <nav className="sticky bottom-0 border-t border-border bg-surface">
          {bottomNav}
        </nav>
      )}
    </div>
  );
}
