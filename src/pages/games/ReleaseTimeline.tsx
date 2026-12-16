import { formatDay, localDateOf } from '@/domain/dates';
import type { ReleaseHistoryEntry } from '@/domain/games/game';
import { formatRelease } from '@/domain/games/release';
import { Badge } from '@/ui/Badge';
import { Card } from '@/ui/Card';

/**
 * "Histórico de lançamento" (S3, R13): every release the game had, oldest
 * first, with the day it was recorded (device time zone); the last one is the
 * current release.
 */
export function ReleaseTimeline({
  history,
}: {
  history: readonly ReleaseHistoryEntry[];
}): React.JSX.Element {
  const last = history.length - 1;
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
            {index === last ? <Badge tone="success">atual</Badge> : null}
          </li>
        ))}
      </ol>
    </Card>
  );
}
