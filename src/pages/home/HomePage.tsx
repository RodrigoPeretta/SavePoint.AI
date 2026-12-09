import { Link } from 'react-router';
import { Card } from '@/ui/Card';
import { PageShell } from '@/ui/PageShell';

/**
 * Provisional Backlog screen (F01 S11): where the app opens after the login.
 * F02 replaces it with the real navigation and F03 onwards fill the list.
 */
export function HomePage(): React.JSX.Element {
  return (
    <PageShell title="Backlog">
      <Card>
        <p className="text-text">Nenhum jogo ainda.</p>
      </Card>
      <Link
        to="/configuracoes"
        className="self-start rounded-md text-sm font-semibold text-accent underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Configurações
      </Link>
    </PageShell>
  );
}
