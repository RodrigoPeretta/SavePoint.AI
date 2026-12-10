import { useId } from 'react';

export interface RadioOption {
  value: string;
  label: string;
}

interface RadioGroupProps {
  /** Visible label and accessible name of the group. */
  label: string;
  options: readonly RadioOption[];
  /** The checked value, or `null` when none is checked. */
  value: string | null;
  onChange: (value: string) => void;
  error?: string;
}

/**
 * Group of native radio buttons (`role="radiogroup"`): one Tab stop, arrows
 * move the choice. Starts with nothing checked when `value` is `null`.
 */
export function RadioGroup({
  label,
  options,
  value,
  onChange,
  error,
}: RadioGroupProps): React.JSX.Element {
  const id = useId();
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1">
      <span id={labelId} className="text-sm font-semibold text-text">
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-describedby={error === undefined ? undefined : errorId}
        className="flex flex-wrap gap-2"
      >
        {options.map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-sm text-text has-checked:border-accent has-checked:bg-surface-raised has-focus-visible:outline-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name={id}
              value={option.value}
              checked={value === option.value}
              onChange={() => {
                onChange(option.value);
              }}
              className="accent-accent"
            />
            {option.label}
          </label>
        ))}
      </div>
      {error === undefined ? null : (
        <p id={errorId} className="text-xs text-error">
          {error}
        </p>
      )}
    </div>
  );
}
