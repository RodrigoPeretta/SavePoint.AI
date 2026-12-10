import { useSignOut } from '@/data/auth';
import { useHealth } from '@/data/health';
import { BackLink } from '@/ui/BackLink';
import { Badge } from '@/ui/Badge';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Message } from '@/ui/Message';
import { PageShell } from '@/ui/PageShell';

type HealthQuery = ReturnType<typeof useHealth>;

/**
 * Provisional Settings screen (F01 S14): "Sair" and the state of the environment
 * that the F00 home page used to show. F02 adds the other options.
 */
export function SettingsPage(): React.JSX.Element {
  const health = useHealth();
  const signOut = useSignOut();

  return (
    <PageShell title="Configurações" headerAction={<BackLink />}>
      <Card title="Conta">
        {signOut.isError ? (
          <Message tone="error">Não foi possível sair. Tente de novo.</Message>
        ) : null}
        <Button
          variant="secondary"
          disabled={signOut.isPending}
          onClick={() => {
            signOut.mutate();
          }}
        >
          Sair
        </Button>
      </Card>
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
    return <Message>Carregando o estado do app e do banco…</Message>;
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
