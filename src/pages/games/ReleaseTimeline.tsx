import { useReleaseHistory } from '@/data/release-history';
import { formatDay, localDateOf } from '@/domain/dates';
import { formatRelease } from '@/domain/games/release';
import { Badge } from '@/ui/Badge';
import { Card } from '@/ui/Card';
import { Message } from '@/ui/Message';

/**
 * "Histórico de lançamento" (S3, R13): every release the game had, oldest
 * first, with the day it was recorded (device time zone); the last one is the
 * current release.
 */
export function ReleaseTimeline({
  gameId,
}: {
  gameId: string;
}): React.JSX.Element {
  const history = useReleaseHistory(gameId);
  let content: React.JSX.Element;
  if (history.data === undefined) {
    content = history.isError ? (
      <Message tone="error">Não foi possível carregar o histórico.</Message>
    ) : (
      <Message>Carregando…</Message>
    );
  } else {
    const last = history.data.length - 1;
    content = (
      <ol className="flex w-full flex-col gap-2">
        {history.data.map((entry, index) => (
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
    );
  }
  return <Card title="Histórico de lançamento">{content}</Card>;
}
