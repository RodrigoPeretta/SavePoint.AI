import { useState } from 'react';
import { useBacklogAction, useUndoCompletion, type Game } from '@/data/games';
import { localToday } from '@/domain/dates';
import {
  applyBacklogAction,
  availableActions,
  type BacklogAction,
} from '@/domain/games/backlog';
import { canUndoCompletion } from '@/domain/games/completion';
import { Button, type ButtonVariant } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Dialog } from '@/ui/Dialog';
import { Message } from '@/ui/Message';
import { AbandonDialog } from './AbandonDialog';
import { CompleteDialog, type CompleteTarget } from './CompleteDialog';
import { ACTION_NAMES } from './detail-texts';
import { SAVE_FAILED } from './messages';

/** Zerei is green and Abandonei red (F17 S22); the others are neutral. */
function variantOf(action: BacklogAction): ButtonVariant {
  if (action === 'complete') return 'success';
  return action === 'abandon' ? 'danger' : 'secondary';
}

type OpenDialog = 'complete' | 'abandon' | 'undo' | null;

function UndoForm({
  game,
  onClose,
}: {
  game: Game;
  onClose: () => void;
}): React.JSX.Element {
  const undo = useUndoCompletion();
  return (
    <>
      {undo.isError ? <Message tone="error">{SAVE_FAILED}</Message> : null}
      <Button
        disabled={undo.isPending || !canUndoCompletion(game.backlogStatus)}
        onClick={() => {
          undo.mutate(game.id, { onSuccess: onClose });
        }}
      >
        {undo.isPending ? 'Salvando…' : 'Desfazer'}
      </Button>
      <Button variant="secondary" onClick={onClose}>
        Cancelar
      </Button>
    </>
  );
}

/**
 * Backlog actions of the status (R19, S9): Pôr na fila, Começar a jogar, Jogar
 * de novo and Tirar do backlog write at once; Zerei and Abandonei open their
 * dialogs; Desfazer Zerei asks for confirmation (R21).
 */
export function BacklogActions({ game }: { game: Game }): React.JSX.Element {
  const backlog = useBacklogAction();
  const [running, setRunning] = useState<BacklogAction | null>(null);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const close = (): void => {
    setDialog(null);
  };
  const completeTarget: CompleteTarget | null =
    dialog === 'complete' ? { kind: 'complete', gameId: game.id } : null;

  const run = (action: BacklogAction): void => {
    switch (action) {
      case 'complete':
        setDialog('complete');
        return;
      case 'abandon':
        setDialog('abandon');
        return;
      case 'undo-completion':
        setDialog('undo');
        return;
      default:
        if (backlog.isPending) return;
        setRunning(action);
        backlog.mutate(
          {
            id: game.id,
            patch: applyBacklogAction(
              game,
              action,
              new Date().toISOString(),
              localToday(),
            ),
          },
          {
            onSettled: () => {
              setRunning(null);
            },
          },
        );
    }
  };

  return (
    <Card title="Status">
      <div className="flex w-full flex-wrap gap-2">
        {availableActions(game.backlogStatus).map((action) => (
          <Button
            key={action}
            variant={variantOf(action)}
            disabled={backlog.isPending}
            onClick={() => {
              run(action);
            }}
          >
            {running === action ? 'Salvando…' : ACTION_NAMES[action]}
          </Button>
        ))}
      </div>
      {backlog.isError ? <Message tone="error">{SAVE_FAILED}</Message> : null}
      <CompleteDialog target={completeTarget} onClose={close} />
      <AbandonDialog game={game} open={dialog === 'abandon'} onClose={close} />
      <Dialog
        open={dialog === 'undo'}
        onOpenChange={(open) => {
          if (!open) close();
        }}
        title="Desfazer Zerei"
        description="Desfazer a última zerada? O mês, a nota e o comentário dela serão apagados."
      >
        {dialog === 'undo' ? <UndoForm game={game} onClose={close} /> : null}
      </Dialog>
    </Card>
  );
}
