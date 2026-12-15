import { useId, type ReactNode } from 'react';

interface ToggleProps {
  /** Visible label and accessible name of the switch. */
  label: string;
  checked: boolean;
  /**
   * Ignores clicks for now (a save is running). The switch keeps the focus: a
   * native `disabled` would drop it in the middle of the keyboard flow (F17 S27).
   */
  disabled?: boolean;
  onChange: (next: boolean) => void;
  /** Shown before the label, in the same row (for example, a PlatformLogo). */
  leading?: ReactNode;
}

/** On/off switch (`role="switch"`, `aria-checked`) in a labelled row. */
export function Toggle({
  label,
  checked,
  disabled = false,
  onChange,
  leading,
}: ToggleProps): React.JSX.Element {
  const labelId = useId();
  return (
    <div className="flex w-full items-center gap-3">
      {leading}
      <span id={labelId} className="flex-1 text-sm text-text">
        {label}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-disabled={disabled}
        onClick={() => {
          if (!disabled) onChange(!checked);
        }}
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-disabled:cursor-not-allowed aria-disabled:opacity-60 ${
          checked
            ? 'border-accent bg-accent'
            : 'border-border bg-surface-raised'
        }`}
      >
        <span
          aria-hidden="true"
          className={`inline-block h-5 w-5 rounded-full bg-text shadow-card transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}
