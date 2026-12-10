import { useState } from 'react';
import { useBacklogAction, type Game } from '@/data/games';
import { localToday, monthStart, yearOf } from '@/domain/dates';
import { applyBacklogAction, validateAbandon } from '@/domain/games/backlog';
import { Button } from '@/ui/Button';
import { Dialog } from '@/ui/Dialog';
import { Message } from '@/ui/Message';
import { MONTH_OUT_OF_RANGE } from './detail-texts';
import { SAVE_FAILED } from './messages';
import { MonthYearFields, monthYearOf, typedMonth } from './MonthYearFields';

interface AbandonDialogProps {
  game: Game;
  open: boolean;
  onClose: () => void;
}

function AbandonForm({
  game,
  onClose,
}: {
  game: Game;
  onClose: () => void;
}): React.JSX.Element {
  const backlog = useBacklogAction();
  const today = localToday();
  const [month, setMonth] = useState(() => monthYearOf(monthStart(today)));
  const [invalid, setInvalid] = useState(false);

  const save = (): void => {
    if (backlog.isPending) return;
    const chosen = validateAbandon(typedMonth(month), today);
    if (!chosen.ok) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    backlog.mutate(
      {
        id: game.id,
        patch: applyBacklogAction(
          game,
          'abandon',
          new Date().toISOString(),
          today,
          chosen.value,
        ),
      },
      { onSuccess: onClose },
    );
  };

  return (
    <>
      <MonthYearFields
        value={month}
        onChange={setMonth}
        currentYear={yearOf(today)}
        error={invalid ? MONTH_OUT_OF_RANGE : undefined}
      />
      {backlog.isError ? <Message tone="error">{SAVE_FAILED}</Message> : null}
      <Button onClick={save} disabled={backlog.isPending}>
        {backlog.isPending ? 'Salvando…' : 'Salvar'}
      </Button>
      <Button variant="secondary" onClick={onClose}>
        Cancelar
      </Button>
    </>
  );
}

/** Abandonei (R22): the month the game was dropped, the current month by default. */
export function AbandonDialog({
  game,
  open,
  onClose,
}: AbandonDialogProps): React.JSX.Element {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title="Abandonei"
      description="Mês em que você parou de jogar."
    >
      {open ? <AbandonForm game={game} onClose={onClose} /> : null}
    </Dialog>
  );
}
