import type { DelayAnswer } from '@/domain/games/edit-game';
import { formatRelease, type Release } from '@/domain/games/release';
import { Button } from '@/ui/Button';
import { Dialog } from '@/ui/Dialog';

interface DelayQuestionDialogProps {
  from: Release;
  /** The release to save, or `null` while there is nothing to ask. */
  to: Release | null;
  onAnswer: (answer: DelayAnswer) => void;
  /** "Voltar", Esc or a click outside: nothing is saved. */
  onBack: () => void;
}

/** "Foi adiado ou é correção?" (R29, S12): whether a date typed by hand counts as a delay. */
export function DelayQuestionDialog({
  from,
  to,
  onAnswer,
  onBack,
}: DelayQuestionDialogProps): React.JSX.Element {
  return (
    <Dialog
      open={to !== null}
      onOpenChange={(open) => {
        if (!open) onBack();
      }}
      title="Foi adiado ou é correção?"
      description={
        to === null
          ? ''
          : `Lançamento: ${formatRelease(from)} → ${formatRelease(to)}. Uma correção não conta como adiamento.`
      }
    >
      <Button
        onClick={() => {
          onAnswer('delay');
        }}
      >
        Foi adiado
      </Button>
      <Button
        variant="secondary"
        onClick={() => {
          onAnswer('fix');
        }}
      >
        É correção
      </Button>
      <Button variant="secondary" onClick={onBack}>
        Voltar
      </Button>
    </Dialog>
  );
}
