import { useId, type TextareaHTMLAttributes } from 'react';

interface TextAreaProps extends Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  'id' | 'value'
> {
  label: string;
  value: string;
  /** Characters counted against `limit` (the caller decides how to count). */
  count: number;
  /** Shown as the counter `<count>/<limit>`, in error above it. */
  limit: number;
  error?: string;
}

/** Multi-line text with label, a `<n>/<limit>` counter and an error message. */
export function TextArea({
  label,
  value,
  count,
  limit,
  error,
  className = '',
  ...props
}: TextAreaProps): React.JSX.Element {
  const id = useId();
  const counterId = `${id}-counter`;
  const errorId = `${id}-error`;
  const over = count > limit;
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-sm font-semibold text-text">
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        rows={3}
        aria-invalid={over || error !== undefined ? true : undefined}
        aria-describedby={
          error === undefined ? counterId : `${counterId} ${errorId}`
        }
        className="resize-y rounded-md border border-border bg-surface px-3 py-2 text-text focus-visible:outline-2 focus-visible:outline-accent aria-invalid:border-error"
        {...props}
      />
      <p
        id={counterId}
        className={`self-end text-xs ${over ? 'font-semibold text-error' : 'text-text-muted'}`}
      >
        {`${String(count)}/${String(limit)}`}
      </p>
      {error === undefined ? null : (
        <p id={errorId} className="text-xs text-error">
          {error}
        </p>
      )}
    </div>
  );
}
