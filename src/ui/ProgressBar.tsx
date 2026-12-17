import type { ReactNode } from 'react';

interface ProgressBarProps {
  id: string;
  /** Accessible name of the strip. */
  label: string;
  /** What is going on, announced when it changes; `null` = nothing to show. */
  text: string | null;
  /** More about the result, one per line, announced with the text. */
  notes?: readonly string[];
  /** How far it got, from 0 to 1; `null` without a measure. */
  progress: number | null;
  /** The buttons of the strip. */
  children: ReactNode;
}

/**
 * Strip at the top of the content with the progress of a long job and, later,
 * its result. It takes room in the page instead of covering it. The announced
 * element is always in the page, also while empty: a screen reader only notices
 * the first text if the element was already there.
 */
export function ProgressBar({
  id,
  label,
  text,
  notes = [],
  progress,
  children,
}: ProgressBarProps): React.JSX.Element {
  const shown = text !== null;
  return (
    <div
      id={id}
      role="group"
      aria-label={label}
      tabIndex={-1}
      data-progress-bar={shown ? '' : undefined}
      className={
        shown
          ? 'sticky top-(--offline-notice-height) z-20 border-b border-border bg-surface-raised shadow-card focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent'
          : 'sr-only'
      }
    >
      <div
        className={
          shown
            ? 'mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 lg:max-w-6xl lg:px-8'
            : ''
        }
      >
        <p
          role="status"
          className="min-w-0 text-sm font-semibold wrap-anywhere text-text"
        >
          {text}
          {notes.map((note) => (
            <span key={note} className="block font-normal">
              {note}
            </span>
          ))}
        </p>
        {shown ? <div className="flex flex-wrap gap-2">{children}</div> : null}
      </div>
      {progress === null ? null : (
        <div aria-hidden="true" className="h-1 w-full bg-border">
          <div
            className="h-full bg-accent transition-[width]"
            style={{ width: `${String(Math.round(progress * 100))}%` }}
          />
        </div>
      )}
    </div>
  );
}
