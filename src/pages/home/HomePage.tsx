import { Card } from '@/ui/Card';
import { Message } from '@/ui/Message';
import { PageShell } from '@/ui/PageShell';
import { TextLink } from '@/ui/TextLink';

/**
 * Provisional Backlog screen (F01 S11): where the app opens after the login.
 * F02 replaces it with the real navigation and F03 onwards fill the list.
 */
export function HomePage(): React.JSX.Element {
  return (
    <PageShell title="Backlog">
      <Card>
        <Message>Nenhum jogo ainda.</Message>
      </Card>
      <TextLink to="/configuracoes">Configurações</TextLink>
    </PageShell>
  );
}
