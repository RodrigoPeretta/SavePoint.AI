import { MONTH_ABBREVIATIONS } from '@/domain/dates';
import { Select } from '@/ui/Select';

/** First year of a completion or abandonment (R20, R22). */
const FIRST_YEAR = 1970;

export interface MonthYear {
  /** `01` to `12`. */
  readonly month: string;
  /** Four digits. */
  readonly year: string;
}

/** A stored month (`YYYY-MM-01`) as the two selects hold it. */
export function monthYearOf(month: string): MonthYear {
  return { month: month.slice(5, 7), year: month.slice(0, 4) };
}

/** The selects back to the `YYYY-MM` the domain validates. */
export function typedMonth(value: MonthYear): string {
  return `${value.year}-${value.month}`;
}

interface MonthYearFieldsProps {
  value: MonthYear;
  onChange: (value: MonthYear) => void;
  currentYear: number;
  error?: string;
  monthLabel?: string;
  yearLabel?: string;
}

/** Month and year selects (R20, R22): jan/1970 up to the current year. */
export function MonthYearFields({
  value,
  onChange,
  currentYear,
  error,
  monthLabel = 'Mês',
  yearLabel = 'Ano',
}: MonthYearFieldsProps): React.JSX.Element {
  const years = Array.from(
    { length: currentYear - FIRST_YEAR + 1 },
    (_, index) => String(currentYear - index),
  );
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-2">
        <Select
          label={monthLabel}
          value={value.month}
          onChange={(month) => {
            onChange({ ...value, month });
          }}
          className="min-w-0 flex-1"
        >
          {MONTH_ABBREVIATIONS.map((name, index) => {
            const month = String(index + 1).padStart(2, '0');
            return (
              <option key={month} value={month}>
                {name}
              </option>
            );
          })}
        </Select>
        <Select
          label={yearLabel}
          value={value.year}
          onChange={(year) => {
            onChange({ ...value, year });
          }}
          className="min-w-0 flex-1"
        >
          {years.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </Select>
      </div>
      {error === undefined ? null : (
        <p role="alert" className="text-xs text-error">
          {error}
        </p>
      )}
    </div>
  );
}
