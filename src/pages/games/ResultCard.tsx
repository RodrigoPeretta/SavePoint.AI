import type { GameSearchResult } from '@shared/games-search';
import { PLATFORM_CATALOG, type Platform } from '@/domain/platforms/catalog';
import { PlatformBadge } from '@/ui/PlatformBadge';

interface ResultCardProps {
  result: GameSearchResult;
  onPick: (result: GameSearchResult) => void;
}

/** The result's platforms, in catalog order (S6). */
function platformsOf(keys: readonly string[]): readonly Platform[] {
  const known = new Set(keys);
  return PLATFORM_CATALOG.filter((platform) => known.has(platform.key));
}

/** One search result (S6): cover or initial, title, year or "Sem data", short platform badges. */
export function ResultCard({
  result,
  onPick,
}: ResultCardProps): React.JSX.Element {
  const platforms = platformsOf(result.platforms);
  return (
    <button
      type="button"
      onClick={() => {
        onPick(result);
      }}
      className="flex h-full w-full min-w-0 items-center gap-3 rounded-lg border border-border bg-surface p-3 text-left shadow-card transition-colors hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
        <span className="font-semibold wrap-anywhere text-text">
          {result.title}
        </span>
        <span className="text-sm text-text-muted">
          {result.year === null ? 'Sem data' : String(result.year)}
        </span>
        {platforms.length === 0 ? null : (
          <span className="mt-1 flex flex-wrap gap-1">
            {platforms.map((platform) => (
              <PlatformBadge
                key={platform.key}
                platform={platform.key}
                name={platform.name}
                short
              />
            ))}
          </span>
        )}
      </span>
    </button>
  );
}
