import type { AccountCategory } from '@/data/categories';
import { useRefreshGame } from '@/data/game-refresh';
import type { Game } from '@/data/games';
import { localToday } from '@/domain/dates';
import { daysSince } from '@/domain/games/refresh-age';
import { useOnline } from '@/lib/use-online';
import { Button } from '@/ui/Button';
import { Message } from '@/ui/Message';
import { ageText, changeText, SOURCE_FAILURES } from './detail-texts';

interface RefreshPanelProps {
  game: Game;
  categories: readonly AccountCategory[];
}

/**
 * Atualizar of the Detalhe (S3 to S7): the age of the data, the button, and what
 * the last refresh changed, whoever started it (the button, the registration or
 * the link, S8). A game without IGDB has no button (R32).
 */
export function RefreshPanel({
  game,
  categories,
}: RefreshPanelProps): React.JSX.Element {
  const online = useOnline();
  const { pending, outcome, failed, start } = useRefreshGame(game.id);
  const { igdbId } = game;
  const off = pending || !online;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {igdbId === null ? null : (
          <Button
            variant="secondary"
            // Not `disabled`: the button keeps the focus while it runs (F17 S27).
            aria-disabled={off}
            onClick={() => {
              if (!off) start(igdbId);
            }}
          >
            {pending ? 'Atualizando…' : 'Atualizar'}
          </Button>
        )}
        <span className="text-sm text-text-muted">
          {ageText(daysSince(game.refreshedAt, localToday()))}
        </span>
        {igdbId === null ? (
          <span className="text-sm text-text-muted">
            Ligue ao IGDB para atualizar.
          </span>
        ) : null}
      </div>
      <p role="status" className="sr-only">
        {pending ? 'Atualização do jogo em andamento' : ''}
      </p>
      {failed ? (
        <Message tone="error">
          Não foi possível atualizar. Tente de novo.
        </Message>
      ) : null}
      {outcome === null ? null : outcome.failure !== null ? (
        <Message tone="error">{SOURCE_FAILURES[outcome.failure]}</Message>
      ) : outcome.changes.length === 0 ? (
        <Message>Nada mudou.</Message>
      ) : (
        <Message>
          <ul className="flex flex-col gap-1">
            {outcome.changes.map((change) => (
              <li key={change.kind}>{changeText(change, categories)}</li>
            ))}
          </ul>
        </Message>
      )}
    </div>
  );
}
