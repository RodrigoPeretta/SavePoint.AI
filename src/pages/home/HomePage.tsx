import { useHealth } from '@/data/health';
import { Badge } from '@/ui/Badge';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Message } from '@/ui/Message';
import { PageShell } from '@/ui/PageShell';

type HealthQuery = ReturnType<typeof useHealth>;

/** Home page (F00): the app name and the state of the environment. */
export function HomePage(): React.JSX.Element {
  const health = useHealth();

  return (
    <PageShell title="SavePoint">
      <Card title="Ambiente">
        <HealthState health={health} />
      </Card>
    </PageShell>
  );
}

function HealthState({ health }: { health: HealthQuery }): React.JSX.Element {
  const retry = (): void => {
    void health.refetch();
  };

  if (health.isPending) {
    return <Message>Carregando o estado do ambiente…</Message>;
  }

  if (health.isError) {
    return (
      <>
        <Message tone="error">
          Não foi possível consultar a saúde do app.
        </Message>
        <Button variant="secondary" onClick={retry}>
          Tentar de novo
        </Button>
      </>
    );
  }

  if (health.data.db === 'down') {
    return (
      <>
        <Badge tone="success">App ok</Badge>
        <Message tone="error">O banco não está respondendo.</Message>
        <Button variant="secondary" onClick={retry}>
          Tentar de novo
        </Button>
      </>
    );
  }

  return (
    <>
      <Badge tone="success">App ok</Badge>
      <Badge tone="success">Banco ok</Badge>
    </>
  );
}
