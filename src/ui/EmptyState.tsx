interface EmptyStateProps {
  title: string;
  /** What to do to fill the list. */
  hint: string;
}

/** Empty list: a title and a hint of how to add items (S10). */
export function EmptyState({
  title,
  hint,
}: EmptyStateProps): React.JSX.Element {
  return (
    <section className="flex flex-col items-center gap-2 rounded-lg border border-border bg-surface px-6 py-10 text-center shadow-card">
      <p className="font-display text-lg font-semibold text-text">{title}</p>
      <p className="max-w-sm text-sm text-text-muted">{hint}</p>
    </section>
  );
}
