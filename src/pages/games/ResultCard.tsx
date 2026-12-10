import type { GameSearchResult } from '@shared/games-search';
import { PLATFORM_CATALOG } from '@/domain/platforms/catalog';

interface ResultCardProps {
  result: GameSearchResult;
  onPick: (result: GameSearchResult) => void;
}

/** Names of the result's platforms, in catalog order, joined by " · " (S6). */
function platformNames(keys: readonly string[]): string {
  const known = new Set(keys);
  return PLATFORM_CATALOG.filter((platform) => known.has(platform.key))
    .map((platform) => platform.name)
    .join(' · ');
}

/** One search result (S6): cover or initial, title, year or "Sem data", platforms. */
export function ResultCard({
  result,
  onPick,
}: ResultCardProps): React.JSX.Element {
  const platforms = platformNames(result.platforms);
  return (
    <button
      type="button"
      onClick={() => {
        onPick(result);
      }}
      className="flex w-full min-w-0 items-center gap-3 rounded-lg border border-border bg-surface p-3 text-left shadow-card transition-colors hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {result.coverUrl === null ? (
        <span
          aria-hidden="true"
          className="flex h-16 w-12 shrink-0 items-center justify-center rounded-sm border border-border bg-surface-raised font-display text-xl font-bold text-text-muted"
        >
          {result.title.charAt(0).toLocaleUpperCase('pt-BR')}
        </span>
      ) : (
        <img
          src={result.coverUrl}
          alt={`Capa de ${result.title}`}
          width={48}
          height={64}
          loading="lazy"
          className="h-16 w-12 shrink-0 rounded-sm object-cover"
        />
      )}
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-semibold break-words text-text">
          {result.title}
        </span>
        <span className="text-sm text-text-muted">
          {result.year === null ? 'Sem data' : String(result.year)}
        </span>
        {platforms === '' ? null : (
          <span className="text-xs text-text-muted">{platforms}</span>
        )}
      </span>
    </button>
  );
}
