import { BackLink } from '@/ui/BackLink';
import { Card } from '@/ui/Card';
import { Message } from '@/ui/Message';
import { PageShell } from '@/ui/PageShell';

/**
 * Provisional "Adicionar jogo" screen (`/adicionar`, S3), opened by the "+".
 * F03 replaces its content; the route stays.
 */
export function AddGamePage(): React.JSX.Element {
  return (
    <PageShell title="Adicionar jogo" headerAction={<BackLink />}>
      <Card>
        <Message>Chega na próxima versão.</Message>
      </Card>
    </PageShell>
  );
}
