import type { ReactNode } from 'react';
import type { AccountCategory } from '@/data/categories';
import type { Game } from '@/data/games';
import { localToday } from '@/domain/dates';
import { releaseBadge } from '@/domain/games/delay';
import { formatHours } from '@/domain/games/playtime';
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

/** F06 S12: how to fill what no source found, in a game with IGDB and without the page. */
function PasteHint({
  site,
  shown,
}: {
  site: string;
  shown: boolean;
}): React.JSX.Element | null {
  if (!shown) return null;
  return (
    <span className="text-xs text-text-muted">
      {`Se o jogo está no ${site}, cole o link em Editar.`}
    </span>
  );
}

/** F06 S12, R35: the critic score, saying when it is the overall one. */
function CriticScore({ game }: { game: Game }): React.JSX.Element {
  if (game.criticScore === null) {
    return (
      <span className="flex min-w-0 flex-col">
        Sem nota
        <PasteHint
          site="Metacritic"
          shown={game.igdbId !== null && game.metacriticSlug === null}
        />
      </span>
    );
  }
  return (
    <span>
      {game.criticScore}
      {game.criticScoreOrigin === 'overall' ? (
        <span className="text-text-muted"> (nota geral)</span>
      ) : null}
    </span>
  );
}

/** F06 S12, R36: the times there are, saying when they came from IGDB. */
function Playtime({ game }: { game: Game }): React.JSX.Element {
  const { playtimeMain: main, playtimeMainExtra: mainExtra } = game;
  if (main === null && mainExtra === null) {
    return (
      <span className="flex min-w-0 flex-col">
        Sem tempo
        <PasteHint
          site="HowLongToBeat"
          shown={game.igdbId !== null && game.hltbId === null}
        />
      </span>
    );
  }
  return (
    <span className="flex min-w-0 flex-col">
      {mainExtra === null ? null : (
        <span>{`Main + Extra: ${formatHours(mainExtra)}`}</span>
      )}
      {main === null ? null : <span>{`Main: ${formatHours(main)}`}</span>}
      {game.playtimeOrigin === 'igdb' ? (
        <span className="text-xs text-text-muted">Fonte: IGDB</span>
      ) : null}
    </span>
  );
}

/**
 * Read view of the game (S1, F06 S12): cover (or initial), platform badge,
 * ownership, backlog, category, release, critic score, play time and the IGDB
 * link state; every locked field shows its lock button.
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
          <Row label="Nota da crítica">
            <CriticScore game={game} />
            <LockButton game={game} field="score" />
          </Row>
          <Row label="Tempo de jogo">
            <Playtime game={game} />
            <LockButton game={game} field="playtime" />
          </Row>
          <Row label="IGDB">
            <span>{game.igdbId === null ? 'Sem IGDB' : 'Ligado ao IGDB'}</span>
          </Row>
        </dl>
      </div>
    </Card>
  );
}
