import { useLocation, useSearchParams } from 'react-router';
import { useGames, type Game } from '@/data/games';
import { formatMonthTitle, localYear } from '@/domain/dates';
import {
  completedList,
  completionPlatforms,
  completionYears,
  type CompletedFilters as Filters,
} from '@/domain/games/completed-list';
import { useContentFocus } from '@/lib/use-content-focus';
import type { BackState } from '@/ui/BackLink';
import { Button } from '@/ui/Button';
import { EmptyState } from '@/ui/EmptyState';
import { Message } from '@/ui/Message';
import { CompletedCard } from './CompletedCard';
import { CompletedFilters } from './CompletedFilters';

const YEAR_PARAM = 'ano';
const PLATFORM_PARAM = 'plataforma';
const ALL_YEARS = 'todos';

/** The filters of the address; a missing or unknown value is the default (S1). */
function readFilters(
  params: URLSearchParams,
  years: readonly number[],
  platforms: readonly string[],
  currentYear: number,
): Filters {
  const year = params.get(YEAR_PARAM);
  const platform = params.get(PLATFORM_PARAM);
  return {
    year:
      year === ALL_YEARS
        ? null
        : (years.find((item) => String(item) === year) ?? currentYear),
    platform: platforms.find((item) => item === platform) ?? null,
  };
}

/** The address of the filters; a default value stays out of it. */
function writeFilters(
  { year, platform }: Filters,
  currentYear: number,
): URLSearchParams {
  const params = new URLSearchParams();
  if (year !== currentYear) {
    params.set(YEAR_PARAM, year === null ? ALL_YEARS : String(year));
  }
  if (platform !== null) params.set(PLATFORM_PARAM, platform);
  return params;
}

/** S5: "9 zerados em 2026", "1 zerado em 2026", "31 zerados". */
function totalText(count: number, year: number | null): string {
  const total = `${String(count)} ${count === 1 ? 'zerado' : 'zerados'}`;
  return year === null ? total : `${total} em ${String(year)}`;
}

/** S5: "média 8,9", "média 9". */
function averageText(average: number): string {
  return `média ${average.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}`;
}

/** The history of an account with at least one completion: filters, total, months. */
function CompletedHistory({
  games,
}: {
  games: readonly Game[];
}): React.JSX.Element {
  const [params, setParams] = useSearchParams();
  const { search } = useLocation();
  const currentYear = localYear();
  const years = completionYears(games, currentYear);
  const platforms = completionPlatforms(games);
  const filters = readFilters(params, years, platforms, currentYear);
  const { count, averageRating, months } = completedList(games, filters);
  // "Ver todos os anos" goes away when it is used: the focus moves to the content.
  useContentFocus(count === 0 ? 'empty' : 'list');
  const back: BackState = { from: '/zerados', search };
  const changeFilters = (next: Filters): void => {
    setParams(writeFilters(next, currentYear), { replace: true });
  };

  return (
    <>
      <CompletedFilters
        years={years}
        platforms={platforms}
        filters={filters}
        onChange={changeFilters}
      />
      <p
        role="status"
        className="flex flex-wrap items-baseline gap-x-2 text-sm text-text-muted"
      >
        <span className="font-display text-lg font-semibold text-text">
          {totalText(count, filters.year)}
        </span>
        {averageRating === null ? null : (
          <>
            <span aria-hidden="true">•</span>
            <span>{averageText(averageRating)}</span>
          </>
        )}
      </p>
      {count === 0 ? (
        <section className="flex flex-col items-center gap-4 rounded-lg border border-border bg-surface px-6 py-10 text-center shadow-card">
          <p className="text-text">Nenhum jogo zerado com estes filtros.</p>
          <Button
            variant="secondary"
            onClick={() => {
              changeFilters({ year: null, platform: null });
            }}
          >
            Ver todos os anos
          </Button>
        </section>
      ) : (
        months.map(({ month, entries }) => (
          <section key={month} className="flex flex-col gap-3">
            <h2 className="font-display text-lg font-semibold text-text">
              {formatMonthTitle(month)}
            </h2>
            <ul className="grid grid-cols-1 gap-3 lg:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] lg:gap-4">
              {entries.map((entry) => (
                <li key={entry.completion.id} className="min-w-0">
                  <CompletedCard entry={entry} back={back} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </>
  );
}

/**
 * Zerados tab (`/zerados`, F10): the completions of the account by month, read
 * from the collection (architecture/TD-15), with the filters in the address.
 */
export function CompletedPage(): React.JSX.Element {
  const games = useGames((all) => all);

  if (games.data === undefined) {
    return games.isError ? (
      <>
        <Message tone="error">
          Não foi possível carregar os jogos zerados.
        </Message>
        <Button
          variant="secondary"
          onClick={() => {
            void games.refetch();
          }}
          className="self-start"
        >
          Tentar de novo
        </Button>
      </>
    ) : (
      <Message>Carregando…</Message>
    );
  }
  if (games.data.every((game) => game.completions.length === 0)) {
    return (
      <EmptyState
        title="Nenhum jogo zerado ainda."
        hint="Quando você zerar um jogo, ele aparece aqui. Comece adicionando jogos com o +."
        desktopHint="Quando você zerar um jogo, ele aparece aqui. Comece por Adicionar jogo."
      />
    );
  }
  return <CompletedHistory games={games.data} />;
}
