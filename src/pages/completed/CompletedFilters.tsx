import { isPlatformKey, platformName } from '@/domain/platforms/catalog';
import type { CompletedFilters as Filters } from '@/domain/games/completed-list';
import { ChipGroup, type ChipOption } from '@/ui/ChipGroup';
import { Select } from '@/ui/Select';

/** Value of "Todos os anos" and "Todas" in the controls; no year or platform is empty. */
const ALL = '';

interface CompletedFiltersProps {
  years: readonly number[];
  platforms: readonly string[];
  filters: Filters;
  onChange: (filters: Filters) => void;
}

/** Year and platform of the Zerados list (S1, S2): the two combine. */
export function CompletedFilters({
  years,
  platforms,
  filters,
  onChange,
}: CompletedFiltersProps): React.JSX.Element {
  const chips: readonly ChipOption[] = [
    { value: ALL, label: 'Todas' },
    ...platforms.map((platform) => ({
      value: platform,
      label: platformName(platform),
      platform: isPlatformKey(platform) ? platform : undefined,
    })),
  ];
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:gap-6">
      <Select
        label="Ano"
        className="lg:w-44 lg:shrink-0"
        value={filters.year === null ? ALL : String(filters.year)}
        onChange={(value) => {
          onChange({ ...filters, year: value === ALL ? null : Number(value) });
        }}
      >
        <option value={ALL}>Todos os anos</option>
        {years.map((year) => (
          <option key={year} value={String(year)}>
            {year}
          </option>
        ))}
      </Select>
      <ChipGroup
        label="Filtrar por plataforma"
        options={chips}
        value={filters.platform ?? ALL}
        onChange={(value) => {
          onChange({ ...filters, platform: value === ALL ? null : value });
        }}
      />
    </div>
  );
}
