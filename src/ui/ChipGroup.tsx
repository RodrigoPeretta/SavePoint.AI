import { useRef } from 'react';
import { PLATFORM_FILL, type PlatformFillKey } from './platform-fill';

export interface ChipOption {
  value: string;
  label: string;
  /** Fills the chip with the platform's color, like its badge (F17 S16). */
  platform?: PlatformFillKey;
}

interface ChipGroupProps {
  /** Accessible name of the group. */
  label: string;
  options: readonly ChipOption[];
  value: string;
  onChange: (value: string) => void;
}

/**
 * Look of a chip. The checked one has a light border, whatever its color; the
 * focus indicator is an outline outside it, so both show together (F17 S16).
 */
function chipClasses(option: ChipOption, checked: boolean): string {
  const fill =
    option.platform === undefined
      ? 'bg-surface-raised text-text'
      : PLATFORM_FILL[option.platform];
  const border = checked
    ? 'border-text'
    : 'border-transparent hover:border-text-muted';
  return `${fill} ${border}`;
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
            className={`inline-flex cursor-pointer items-center rounded-full border-2 px-3 py-1 text-sm font-semibold select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${chipClasses(option, checked)}`}
          >
            {option.label}
          </div>
        );
      })}
    </div>
  );
}
