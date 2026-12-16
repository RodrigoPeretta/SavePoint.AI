import { useId, type InputHTMLAttributes } from 'react';

interface TextFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'id'
> {
  label: string;
  help?: string;
  error?: string;
}

/**
 * Text input with label, optional help text and error message. The ring follows
 * `:focus-within`: the calendar button of a date input has the focus without matching
 * `:focus` on the input (F17 S27).
 */
export function TextField({
  label,
  help,
  error,
  className = '',
  ...props
}: TextFieldProps): React.JSX.Element {
  const id = useId();
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  const describedBy =
    [help === undefined ? null : helpId, error === undefined ? null : errorId]
      .filter((value) => value !== null)
      .join(' ') || undefined;

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-sm font-semibold text-text">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={describedBy}
        className="rounded-md border border-border bg-surface px-3 py-2 text-text placeholder:text-text-muted focus-within:outline-2 focus-within:outline-accent aria-invalid:border-error"
        {...props}
      />
      {help === undefined ? null : (
        <p id={helpId} className="text-xs text-text-muted">
          {help}
        </p>
      )}
      {error === undefined ? null : (
        <p id={errorId} className="text-xs text-error">
          {error}
        </p>
      )}
    </div>
  );
}
