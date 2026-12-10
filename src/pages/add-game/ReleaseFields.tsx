import type {
  ReleaseFields as Fields,
  ReleasePrecision,
} from '@/domain/games/release';
import { Select } from '@/ui/Select';
import { TextField } from '@/ui/TextField';

const KINDS: readonly { value: ReleasePrecision; label: string }[] = [
  { value: 'day', label: 'Data' },
  { value: 'month', label: 'Mês' },
  { value: 'quarter', label: 'Trimestre' },
  { value: 'year', label: 'Ano' },
  { value: 'tbd', label: 'TBD' },
];

const MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

interface ReleaseFieldsProps {
  precision: ReleasePrecision | null;
  fields: Fields;
  error?: string;
  onPrecision: (precision: ReleasePrecision | null) => void;
  onFields: (fields: Fields) => void;
}

/** Release of the manual form (S10): Data, Mês, Trimestre, Ano or TBD. */
export function ReleaseFields({
  precision,
  fields,
  error,
  onPrecision,
  onFields,
}: ReleaseFieldsProps): React.JSX.Element {
  const yearField = (
    <TextField
      label="Ano"
      inputMode="numeric"
      maxLength={4}
      value={fields.year}
      onChange={(event) => {
        onFields({ ...fields, year: event.target.value });
      }}
      className="min-w-0 flex-1"
    />
  );
  return (
    <div className="flex flex-col gap-2">
      <Select
        label="Lançamento"
        value={precision ?? ''}
        error={error}
        onChange={(next) => {
          onPrecision(KINDS.find((kind) => kind.value === next)?.value ?? null);
        }}
      >
        <option value="" />
        {KINDS.map((kind) => (
          <option key={kind.value} value={kind.value}>
            {kind.label}
          </option>
        ))}
      </Select>
      {precision === 'day' ? (
        <TextField
          label="Data"
          type="date"
          value={fields.date}
          onChange={(event) => {
            onFields({ ...fields, date: event.target.value });
          }}
        />
      ) : null}
      {precision === 'month' ? (
        <div className="flex flex-wrap gap-2">
          <Select
            label="Mês"
            value={fields.month}
            onChange={(month) => {
              onFields({ ...fields, month });
            }}
            className="min-w-0 flex-1"
          >
            <option value="" />
            {MONTHS.map((month, index) => (
              <option key={month} value={String(index + 1)}>
                {month}
              </option>
            ))}
          </Select>
          {yearField}
        </div>
      ) : null}
      {precision === 'quarter' ? (
        <div className="flex flex-wrap gap-2">
          <Select
            label="Trimestre"
            value={fields.quarter}
            onChange={(quarter) => {
              onFields({ ...fields, quarter });
            }}
            className="min-w-0 flex-1"
          >
            <option value="" />
            {[1, 2, 3, 4].map((quarter) => (
              <option key={quarter} value={String(quarter)}>
                {`T${String(quarter)}`}
              </option>
            ))}
          </Select>
          {yearField}
        </div>
      ) : null}
      {precision === 'year' ? yearField : null}
    </div>
  );
}
