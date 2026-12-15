import { QUERY_MIN, type GameSearchResult } from '@shared/games-search';
import { useGameSearch } from '@/data/games-search';
import { platformByKey, type PlatformKey } from '@/domain/platforms/catalog';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { Button } from '@/ui/Button';
import { ChipGroup, type ChipOption } from '@/ui/ChipGroup';
import { Message } from '@/ui/Message';
import { PlatformLogo } from '@/ui/PlatformLogo';
import { TextField } from '@/ui/TextField';
import { ResultCard } from './ResultCard';

const ALL = 'all';
const TYPING_PAUSE_MS = 400;

interface SearchPanelProps {
  text: string;
  onText: (text: string) => void;
  filter: PlatformKey | null;
  onFilter: (filter: PlatformKey | null) => void;
  myPlatforms: readonly PlatformKey[];
  onPick: (result: GameSearchResult) => void;
  /** "Cadastrar sem IGDB"; absent where there is no manual path (Ligar ao IGDB). */
  onManual?: () => void;
}

interface SearchStatusProps {
  text: string;
  waiting: boolean;
  search: ReturnType<typeof useGameSearch>;
  onPick: (result: GameSearchResult) => void;
}

/** What the search shows below the filters (S5). */
function SearchStatus({
  text,
  waiting,
  search,
  onPick,
}: SearchStatusProps): React.JSX.Element | null {
  const length = text.trim().length;
  if (length === 0) return null;
  if (length < QUERY_MIN) return <Message>Digite pelo menos 2 letras.</Message>;
  if (waiting || search.isFetching) return <Message>Buscando…</Message>;
  if (search.isError) {
    return (
      <Message tone="error">
        Busca indisponível agora. Tente de novo ou cadastre sem IGDB.
      </Message>
    );
  }
  if (search.data === undefined) return null;
  if (search.data.length === 0)
    return <Message>Nenhum jogo encontrado.</Message>;
  return (
    <ul
      className="grid gap-2 lg:@2xl:grid-cols-2 lg:@4xl:grid-cols-3"
      aria-label="Resultados"
    >
      {search.data.map((result) => (
        <li key={result.igdbId} className="min-w-0">
          <ResultCard result={result} onPick={onPick} />
        </li>
      ))}
    </ul>
  );
}

/**
 * IGDB search (S5, S6): starts at 2 letters after 400 ms without typing; chips
 * "Todas" and the given platforms filter it. "Cadastrar sem IGDB" when offered.
 */
export function SearchPanel({
  text,
  onText,
  filter,
  onFilter,
  myPlatforms,
  onPick,
  onManual,
}: SearchPanelProps): React.JSX.Element {
  const debounced = useDebouncedValue(text, TYPING_PAUSE_MS);
  const search = useGameSearch(debounced, filter);
  const chips: ChipOption[] = [
    { value: ALL, label: 'Todas' },
    ...myPlatforms.map((key) => ({
      value: key,
      label: platformByKey(key).name,
      // The 3DS has no symbol and its name is already the abbreviation.
      leading:
        key === '3ds'
          ? undefined
          : (checked: boolean) => (
              <PlatformLogo
                platform={key}
                tone={checked ? 'inherit' : 'platform'}
              />
            ),
    })),
  ];

  return (
    <>
      <TextField
        label="Buscar jogo"
        type="search"
        autoComplete="off"
        value={text}
        onChange={(event) => {
          onText(event.target.value);
        }}
      />
      <ChipGroup
        label="Filtrar por plataforma"
        options={chips}
        value={filter ?? ALL}
        onChange={(value) => {
          onFilter(myPlatforms.find((key) => key === value) ?? null);
        }}
      />
      {/* Columns follow the room of the panel: it also opens in a dialog. */}
      <div aria-live="polite" className="@container flex flex-col gap-2">
        <SearchStatus
          text={text}
          waiting={text.trim() !== debounced.trim()}
          search={search}
          onPick={onPick}
        />
      </div>
      {onManual === undefined ? null : (
        <Button variant="secondary" onClick={onManual} className="self-start">
          Cadastrar sem IGDB
        </Button>
      )}
    </>
  );
}
