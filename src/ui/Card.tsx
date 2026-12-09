import type { ReactNode } from 'react';

interface CardProps {
  title?: string;
  children: ReactNode;
}

/** Raised surface that groups related content, stacked with even spacing. */
export function Card({ title, children }: CardProps): React.JSX.Element {
  return (
    <section className="rounded-lg border border-border bg-surface p-4 shadow-card">
      {title === undefined ? null : (
        <h2 className="mb-3 font-display text-lg font-semibold text-text">
          {title}
        </h2>
      )}
      <div className="flex flex-col items-start gap-3">{children}</div>
    </section>
  );
}
