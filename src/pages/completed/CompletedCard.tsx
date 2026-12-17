import { Link } from 'react-router';
import type { CompletedEntry } from '@/domain/games/completed-list';
import { isPlatformKey, platformName } from '@/domain/platforms/catalog';
import type { BackState } from '@/ui/BackLink';
import { GameCover } from '@/ui/GameCover';
import { PlatformBadge } from '@/ui/PlatformBadge';

interface CompletedCardProps {
  entry: CompletedEntry;
  /** Where "Voltar" of the detail returns to: this tab with its filters (S6). */
  back: BackState;
}

/**
 * One completion (S4), with the critic score before the personal one (F06
 * S16): the whole card opens the game's detail. The cover is
 * beside the text on the phone and above it on the desktop (S10).
 */
export function CompletedCard({
  entry: { game, completion },
  back,
}: CompletedCardProps): React.JSX.Element {
  return (
    <Link
      to={`/jogos/${game.id}`}
      state={back}
      className="flex h-full min-w-0 items-start gap-3 rounded-lg border border-border bg-surface p-3 shadow-card transition-colors hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:flex-col"
    >
      <GameCover title={game.title} coverUrl={game.coverUrl} size="card" />
      <span className="flex min-w-0 flex-col items-start gap-1 text-sm text-text-muted">
        <span className="text-base font-semibold wrap-anywhere text-text">
          {game.title}
        </span>
        {isPlatformKey(game.platform) ? (
          <PlatformBadge
            platform={game.platform}
            name={platformName(game.platform)}
          />
        ) : (
          <span className="wrap-anywhere">{platformName(game.platform)}</span>
        )}
        {game.criticScore === null ? null : (
          <span>
            {`Crítica: ${String(game.criticScore)}${game.criticScoreOrigin === 'overall' ? ' (geral)' : ''}`}
          </span>
        )}
        {completion.rating === null ? null : (
          <span>{`Nota: ${String(completion.rating)}/10`}</span>
        )}
        {completion.comment === null ? null : (
          <span className="wrap-anywhere">{completion.comment}</span>
        )}
      </span>
    </Link>
  );
}
