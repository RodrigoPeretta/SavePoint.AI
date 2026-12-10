import { useState } from 'react';
import { useCompleteGame, useUpdateCompletion } from '@/data/games';
import { localToday, yearOf } from '@/domain/dates';
import {
  COMMENT_MAX,
  RATING_MAX,
  commentLength,
  defaultCompletionMonth,
  validateCompletion,
  type CompletionRefusal,
} from '@/domain/games/completion';
import type { Completion } from '@/domain/games/game';
import { Button } from '@/ui/Button';
import { Dialog } from '@/ui/Dialog';
import { Message } from '@/ui/Message';
import { Select } from '@/ui/Select';
import { TextArea } from '@/ui/TextArea';
import { COMMENT_TOO_LONG, MONTH_OUT_OF_RANGE } from './detail-texts';
import { SAVE_FAILED } from './messages';
import { MonthYearFields, monthYearOf, typedMonth } from './MonthYearFields';

/** Zerei for a game, or the edit of one of its completions (S2). */
export type CompleteTarget =
  | { readonly kind: 'complete'; readonly gameId: string }
  | { readonly kind: 'edit'; readonly completion: Completion };

interface CompleteDialogProps {
  target: CompleteTarget | null;
  onClose: () => void;
}

const RATINGS = Array.from({ length: RATING_MAX + 1 }, (_, index) =>
  String(index),
);

function CompleteForm({
  target,
  onClose,
}: {
  target: CompleteTarget;
  onClose: () => void;
}): React.JSX.Element {
  const complete = useCompleteGame();
  const update = useUpdateCompletion();
  const saving = target.kind === 'complete' ? complete : update;
  const today = localToday();
  const initial = target.kind === 'edit' ? target.completion : null;

  const [month, setMonth] = useState(() =>
    monthYearOf(initial?.completedMonth ?? defaultCompletionMonth(today)),
  );
  const [rating, setRating] = useState(
    initial?.rating === null || initial === null ? '' : String(initial.rating),
  );
  const [comment, setComment] = useState(initial?.comment ?? '');
  const [refusal, setRefusal] = useState<CompletionRefusal | null>(null);

  const count = commentLength(comment);
  const tooLong = count > COMMENT_MAX || refusal === 'comment-too-long';

  const save = (): void => {
    if (saving.isPending) return;
    const outcome = validateCompletion(
      {
        month: typedMonth(month),
        rating: rating === '' ? null : Number(rating),
        comment,
      },
      today,
    );
    if (!outcome.ok) {
      setRefusal(outcome.reason);
      return;
    }
    setRefusal(null);
    const callbacks = { onSuccess: onClose };
    if (target.kind === 'complete') {
      complete.mutate(
        { id: target.gameId, completion: outcome.value },
        callbacks,
      );
    } else {
      update.mutate(
        { id: target.completion.id, completion: outcome.value },
        callbacks,
      );
    }
  };

  return (
    <>
      <MonthYearFields
        value={month}
        onChange={setMonth}
        currentYear={yearOf(today)}
        error={
          refusal === 'month-out-of-range' ? MONTH_OUT_OF_RANGE : undefined
        }
      />
      <Select label="Nota" value={rating} onChange={setRating}>
        <option value="">Sem nota</option>
        {RATINGS.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </Select>
      <TextArea
        label="Comentário"
        value={comment}
        count={count}
        limit={COMMENT_MAX}
        error={tooLong ? COMMENT_TOO_LONG : undefined}
        onChange={(event) => {
          setComment(event.target.value);
        }}
      />
      {saving.isError ? <Message tone="error">{SAVE_FAILED}</Message> : null}
      <Button onClick={save} disabled={saving.isPending}>
        {saving.isPending ? 'Salvando…' : 'Salvar'}
      </Button>
      <Button variant="secondary" onClick={onClose}>
        Cancelar
      </Button>
    </>
  );
}

/**
 * Zerei (R20, S9) and the edit of a completion (S2): month/year (the current
 * month by default), rating 0 to 10 or "Sem nota" and a comment with a
 * `<n>/140` counter; above 140 the counter is in error and Salvar is refused.
 */
export function CompleteDialog({
  target,
  onClose,
}: CompleteDialogProps): React.JSX.Element {
  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={target?.kind === 'edit' ? 'Editar zerada' : 'Zerei'}
      description="Mês em que zerou, nota e comentário (opcionais)."
    >
      {target === null ? null : (
        <CompleteForm target={target} onClose={onClose} />
      )}
    </Dialog>
  );
}
