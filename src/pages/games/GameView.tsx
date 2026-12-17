import type { ReactNode } from 'react';
import type { AccountCategory } from '@/data/categories';
import type { Game } from '@/data/games';
import { localToday } from '@/domain/dates';
import { releaseBadge } from '@/domain/games/delay';
import { formatRelease } from '@/domain/games/release';
import { isPlatformKey, platformName } from '@/domain/platforms/catalog';
import { Badge } from '@/ui/Badge';
import { Card } from '@/ui/Card';
import { GameCover } from '@/ui/GameCover';
import { PlatformBadge } from '@/ui/PlatformBadge';
import { backlogText, categoryText, ownershipText } from './detail-texts';
import { LockButton } from './LockButton';

interface GameViewProps {
  game: Game;
  categories: readonly AccountCategory[];
}

function Row({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-semibold text-text-muted">{label}</dt>
      <dd className="flex min-w-0 items-center gap-2 text-sm wrap-anywhere text-text">
        {children}
      </dd>
    </div>
  );
}

/** S5, S10: "Adiado (n×)" or "Lançado", and "Atualização parcial". */
function GameBadges({ game }: { game: Game }): React.JSX.Element | null {
  const badge = releaseBadge(game, localToday());
  const partial = game.failedSources.length > 0;
  if (badge === null && !partial) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {badge?.kind === 'delayed' ? (
        <Badge tone="warning" solid>
          {`Adiado (${String(badge.count)}×)`}
        </Badge>
      ) : null}
      {badge?.kind === 'released' ? (
        <Badge tone="success">Lançado</Badge>
      ) : null}
      {partial ? <Badge tone="warning">Atualização parcial</Badge> : null}
    </div>
  );
}

/**
 * Read view of the game (S1): cover (or initial), platform badge,
 * ownership, backlog, category, release and the IGDB link state; every locked
 * field shows its lock button.
 */
export function GameView({
  game,
  categories,
}: GameViewProps): React.JSX.Element {
  const platform = isPlatformKey(game.platform) ? game.platform : null;
  return (
    <Card>
      <GameBadges game={game} />
      <div className="flex w-full min-w-0 items-start gap-4">
        <div className="flex shrink-0 flex-col items-center gap-2">
          <GameCover title={game.title} coverUrl={game.coverUrl} size="large" />
          <LockButton game={game} field="cover" />
        </div>
        <dl className="grid min-w-0 flex-1 grid-cols-1 gap-2">
          <Row label="Plataforma">
            {platform === null ? (
              <span>{platformName(game.platform)}</span>
            ) : (
              <PlatformBadge
                platform={platform}
                name={platformName(platform)}
              />
            )}
          </Row>
          <Row label="Posse">
            <span>{ownershipText(game)}</span>
          </Row>
          <Row label="Backlog">
            <span>{backlogText(game)}</span>
          </Row>
          <Row label="Categoria">
            <span>{categoryText(game, categories)}</span>
            <LockButton game={game} field="category" />
          </Row>
          <Row label="Lançamento">
            <span>{formatRelease(game.release)}</span>
            <LockButton game={game} field="release" />
          </Row>
          <Row label="IGDB">
            <span>{game.igdbId === null ? 'Sem IGDB' : 'Ligado ao IGDB'}</span>
          </Row>
        </dl>
      </div>
    </Card>
  );
}
