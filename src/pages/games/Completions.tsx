import { useState } from 'react';
import { formatMonth } from '@/domain/dates';
import type { Completion } from '@/domain/games/game';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { CompleteDialog, type CompleteTarget } from './CompleteDialog';

/**
 * "Zeradas" (S2): every completion of the game, newest first, with month,
 * rating and comment, each with its own "Editar" (R20 rules). Not shown when
 * the game has none.
 */
export function Completions({
  completions,
}: {
  completions: readonly Completion[];
}): React.JSX.Element | null {
  const [target, setTarget] = useState<CompleteTarget | null>(null);
  if (completions.length === 0) return null;
  return (
    <Card title="Zeradas">
      <ul className="flex w-full flex-col gap-3">
        {completions.map((completion) => {
          const month = formatMonth(completion.completedMonth);
          return (
            <li
              key={completion.id}
              className="flex items-start justify-between gap-3 border-l-2 border-success pl-3"
            >
              <div className="flex min-w-0 flex-col gap-1 text-sm">
                <span className="flex flex-wrap gap-x-3">
                  <span className="font-semibold text-text">{month}</span>
                  {completion.rating === null ? null : (
                    <span className="text-text">{`${String(completion.rating)}/10`}</span>
                  )}
                </span>
                {completion.comment === null ? null : (
                  <p className="wrap-anywhere text-text-muted">
                    {completion.comment}
                  </p>
                )}
              </div>
              <Button
                variant="secondary"
                aria-label={`Editar zerada de ${month}`}
                onClick={() => {
                  setTarget({ kind: 'edit', completion });
                }}
              >
                Editar
              </Button>
            </li>
          );
        })}
      </ul>
      <CompleteDialog
        target={target}
        onClose={() => {
          setTarget(null);
        }}
      />
    </Card>
  );
}
