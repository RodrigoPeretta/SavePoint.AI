import { formatDay, localDateOf } from '@/domain/dates';
import { delayedEntries } from '@/domain/games/delay';
import type { ReleaseHistoryEntry } from '@/domain/games/game';
import { formatRelease } from '@/domain/games/release';
import { Badge } from '@/ui/Badge';
import { Card } from '@/ui/Card';

/**
 * "Histórico de lançamento" (S3, R13): every release the game had, oldest
 * first, with the day it was recorded (device time zone); the last one is the
 * current release. The ones that were a delay say "adiado" (S11).
 */
export function ReleaseTimeline({
  history,
}: {
  history: readonly ReleaseHistoryEntry[];
}): React.JSX.Element {
  const last = history.length - 1;
  const delayed = new Set(delayedEntries(history).map((entry) => entry.id));
  return (
    <Card title="Histórico de lançamento">
      <ol className="flex w-full flex-col gap-2">
        {history.map((entry, index) => (
          <li
            key={entry.id}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 border-l-2 border-border pl-3 text-sm"
          >
            <span className="font-semibold text-text">
              {formatRelease(entry.release)}
            </span>
            <span className="text-text-muted">
              {`registrado em ${formatDay(localDateOf(entry.recordedAt))}`}
            </span>
            {delayed.has(entry.id) ? (
              <Badge tone="warning">adiado</Badge>
            ) : null}
            {index === last ? <Badge tone="success">atual</Badge> : null}
          </li>
        ))}
      </ol>
    </Card>
  );
}
