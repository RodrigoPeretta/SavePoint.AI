import { useParams } from 'react-router';
import { useCategories, type AccountCategory } from '@/data/categories';
import { useGame, type Game } from '@/data/games';
import { genreName, isGenreKey } from '@/domain/games/genres';
import {
  SUBSCRIPTION_SERVICES,
  type BacklogStatus,
  type Ownership,
} from '@/domain/games/new-game';
import { formatRelease } from '@/domain/games/release';
import { isPlatformKey, platformByKey } from '@/domain/platforms/catalog';
import { BackLink } from '@/ui/BackLink';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Message } from '@/ui/Message';
import { PageShell } from '@/ui/PageShell';
import { PlatformDot } from '@/ui/PlatformDot';
import { TextLink } from '@/ui/TextLink';

const OWNERSHIP_NAMES: Record<Ownership, string> = {
  DE_OLHO: 'De olho',
  COMPRADO: 'Comprado',
  ASSINATURA: 'Assinatura',
  NAO_TENHO: 'Não tenho',
};

const BACKLOG_NAMES: Record<BacklogStatus, string> = {
  NA_FILA: 'Na fila',
  JOGANDO: 'Jogando',
  ZERADO: 'Zerado',
  ABANDONADO: 'Abandonado',
};

/** Ownership line (S14): with the service when subscribed, with the year when De olho. */
function ownershipText(game: Game): string {
  const name = OWNERSHIP_NAMES[game.ownership];
  if (game.ownership === 'ASSINATURA') {
    const service =
      game.subscriptionService === 'OUTRO'
        ? game.subscriptionServiceName
        : SUBSCRIPTION_SERVICES.find(
            (item) => item.key === game.subscriptionService,
          )?.name;
    return service === null || service === undefined
      ? name
      : `${name} · ${service}`;
  }
  if (game.ownership === 'DE_OLHO' && game.watchYear !== null) {
    return `${name} · lista de ${String(game.watchYear)}`;
  }
  return name;
}

function categoryText(
  game: Game,
  categories: readonly AccountCategory[],
): string {
  if (game.categoryGenre !== null && isGenreKey(game.categoryGenre)) {
    return genreName(game.categoryGenre);
  }
  const own = categories.find((item) => item.id === game.accountCategoryId);
  return own?.name ?? 'Sem categoria';
}

interface DetailProps {
  game: Game;
  categories: readonly AccountCategory[];
}

function GameDetail({ game, categories }: DetailProps): React.JSX.Element {
  const platform = isPlatformKey(game.platform) ? game.platform : null;
  const rows: [string, React.JSX.Element | string][] = [
    [
      'Plataforma',
      <span key="platform" className="inline-flex items-center gap-2">
        {platform === null ? null : <PlatformDot platform={platform} />}
        <span>
          {platform === null ? game.platform : platformByKey(platform).name}
        </span>
      </span>,
    ],
    ['Posse', ownershipText(game)],
    [
      'Backlog',
      game.backlogStatus === null
        ? 'Fora do backlog'
        : BACKLOG_NAMES[game.backlogStatus],
    ],
    ['Categoria', categoryText(game, categories)],
    ['Lançamento', formatRelease(game.release)],
  ];
  return (
    <Card>
      <div className="flex w-full min-w-0 items-start gap-4">
        {game.coverUrl === null ? (
          <span
            aria-hidden="true"
            className="flex h-32 w-24 shrink-0 items-center justify-center rounded-sm border border-border bg-surface-raised font-display text-3xl font-bold text-text-muted"
          >
            {game.title.charAt(0).toLocaleUpperCase('pt-BR')}
          </span>
        ) : (
          <img
            src={game.coverUrl}
            alt={`Capa de ${game.title}`}
            width={96}
            height={128}
            className="h-32 w-24 shrink-0 rounded-sm object-cover"
          />
        )}
        <dl className="grid min-w-0 flex-1 grid-cols-1 gap-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex flex-col">
              <dt className="text-xs font-semibold text-text-muted">{label}</dt>
              <dd className="text-sm break-words text-text">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  );
}

/**
 * Provisional game detail (`/jogos/:id`, F03 S14), read-only. F04 replaces the
 * content and keeps the route. A game that does not exist or belongs to
 * another account (RLS hides it) is "Jogo não encontrado.".
 */
export function GamePage(): React.JSX.Element {
  const { id = '' } = useParams();
  const game = useGame(id);
  const categories = useCategories();

  let title = 'Jogo';
  let content: React.JSX.Element;
  if (game.data === undefined) {
    content = game.isError ? (
      <>
        <Message tone="error">Não foi possível carregar o jogo.</Message>
        <Button
          variant="secondary"
          onClick={() => {
            void game.refetch();
          }}
          className="self-start"
        >
          Tentar de novo
        </Button>
      </>
    ) : (
      <Message>Carregando…</Message>
    );
  } else if (game.data === null) {
    content = (
      <Card>
        <Message>Jogo não encontrado.</Message>
        <TextLink to="/">Backlog</TextLink>
      </Card>
    );
  } else {
    title = game.data.title;
    content = (
      <GameDetail game={game.data} categories={categories.data ?? []} />
    );
  }

  return (
    <PageShell title={title} headerAction={<BackLink />}>
      {content}
    </PageShell>
  );
}
