export interface ChipOption {
  value: string;
  label: string;
}

interface ChipGroupProps {
  /** Accessible name of the group. */
  label: string;
  options: readonly ChipOption[];
  value: string;
  onChange: (value: string) => void;
}

/**
 * Single-choice row of chips (`role="radiogroup"` of `role="radio"` buttons),
 * used as a filter. Every chip is a Tab stop and wraps to the next line on
 * narrow screens.
 */
export function ChipGroup({
  label,
  options,
  value,
  onChange,
}: ChipGroupProps): React.JSX.Element {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => {
              onChange(option.value);
            }}
            className={`rounded-full border px-3 py-1 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              checked
                ? 'border-accent bg-accent text-text-inverse'
                : 'border-border bg-surface text-text hover:bg-surface-raised'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
