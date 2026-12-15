import { useRef, type ReactNode } from 'react';

export interface ChipOption {
  value: string;
  label: string;
  /** Decorative mark before the label; gets whether the chip is checked. */
  leading?: (checked: boolean) => ReactNode;
}

interface ChipGroupProps {
  /** Accessible name of the group. */
  label: string;
  options: readonly ChipOption[];
  value: string;
  onChange: (value: string) => void;
}

/** Index the key moves to from `current`, or `null` for any other key. */
function targetIndex(
  key: string,
  current: number,
  count: number,
): number | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (current + 1) % count;
    case 'ArrowLeft':
    case 'ArrowUp':
      return (current - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}

/**
 * Single-choice row of chips used as a filter, following the WAI-ARIA radio
 * group pattern (review R-CODE-01): one Tab stop (the checked chip, or the
 * first when none is), arrows and Home/End move the focus and select, Space
 * selects the focused chip. Wraps to the next line on narrow screens.
 */
export function ChipGroup({
  label,
  options,
  value,
  onChange,
}: ChipGroupProps): React.JSX.Element {
  const chips = useRef<(HTMLDivElement | null)[]>([]);
  const checkedIndex = options.findIndex((option) => option.value === value);
  const tabStop = checkedIndex === -1 ? 0 : checkedIndex;

  function select(index: number): void {
    const option = options[index];
    if (option === undefined) return;
    chips.current[index]?.focus();
    onChange(option.value);
  }

  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option, index) => {
        const checked = index === checkedIndex;
        return (
          // A div, not a button: a radio is reached through its group's single
          // Tab stop, like the native radios of RadioGroup.
          <div
            key={option.value}
            ref={(element) => {
              chips.current[index] = element;
            }}
            role="radio"
            aria-checked={checked}
            tabIndex={index === tabStop ? 0 : -1}
            onClick={() => {
              select(index);
            }}
            onKeyDown={(event) => {
              if (event.key === ' ') {
                event.preventDefault();
                select(index);
                return;
              }
              const next = targetIndex(event.key, index, options.length);
              if (next === null) return;
              event.preventDefault();
              select(next);
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold transition-colors select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              checked
                ? 'border-accent bg-accent text-text-inverse'
                : 'border-border bg-surface text-text hover:bg-surface-raised'
            }`}
          >
            {option.leading?.(checked)}
            {option.label}
          </div>
        );
      })}
    </div>
  );
}
