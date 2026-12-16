import { Button } from '@/ui/Button';
import { Dialog } from '@/ui/Dialog';
import { Message } from '@/ui/Message';

interface DeleteGameDialogProps {
  title: string;
  open: boolean;
  pending: boolean;
  failed: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * "Excluir jogo" (R24, S10): nothing is deleted before "Excluir". The delete
 * itself lives in the page, which stays mounted to go to the Backlog after it.
 */
export function DeleteGameDialog({
  title,
  open,
  pending,
  failed,
  onConfirm,
  onClose,
}: DeleteGameDialogProps): React.JSX.Element {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={`Excluir ${title}?`}
      description="O jogo, o histórico de datas e as zeradas serão apagados e isso não pode ser desfeito."
    >
      {failed ? (
        <Message tone="error">Não foi possível excluir. Tente de novo.</Message>
      ) : null}
      <Button variant="danger" onClick={onConfirm} disabled={pending}>
        {pending ? 'Excluindo…' : 'Excluir'}
      </Button>
      <Button variant="secondary" onClick={onClose}>
        Cancelar
      </Button>
    </Dialog>
  );
}
