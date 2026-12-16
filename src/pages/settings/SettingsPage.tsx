import { useState } from 'react';
import { useSignOut } from '@/data/auth';
import { useHealth } from '@/data/health';
import {
  useMyPlatforms,
  usePreferences,
  useSetMyPlatforms,
  useSetSound,
} from '@/data/preferences';
import { useRefreshAll, useStartRefreshAll } from '@/data/refresh-all';
import { PLATFORM_CATALOG, type PlatformKey } from '@/domain/platforms/catalog';
import { togglePlatform } from '@/domain/platforms/my-platforms';
import { useOnline } from '@/lib/use-online';
import { BackLink } from '@/ui/BackLink';
import { Badge } from '@/ui/Badge';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Message } from '@/ui/Message';
import { PageShell } from '@/ui/PageShell';
import { PlatformBadge } from '@/ui/PlatformBadge';
import { Toggle } from '@/ui/Toggle';

type HealthQuery = ReturnType<typeof useHealth>;

const SAVE_FAILED = 'Não foi possível salvar. Tente de novo.';

/**
 * Configurações (S11): Minhas plataformas, Som, Dados (Atualizar todos, F05
 * S13; Importar and Exportar arrive in F14/F15), Conta ("Sair") and Ambiente (F01). Preferences are saved
 * on every tap, with the switches disabled while saving (S13, S14); a failed
 * save shows an error and the switch goes back (S15).
 */
export function SettingsPage(): React.JSX.Element {
  const health = useHealth();
  const signOut = useSignOut();
  const preferences = usePreferences();
  const myPlatforms = useMyPlatforms();
  const setPlatforms = useSetMyPlatforms();
  const setSound = useSetSound();
  const [lastRefused, setLastRefused] = useState(false);

  const saving = setPlatforms.isPending || setSound.isPending;
  const shownPlatforms = setPlatforms.isPending
    ? setPlatforms.variables
    : myPlatforms.data;
  const shownSound = setSound.isPending
    ? setSound.variables
    : preferences.data?.soundEnabled;

  const onPlatform = (key: PlatformKey, on: boolean): void => {
    if (shownPlatforms === undefined) return;
    const result = togglePlatform(shownPlatforms, key, on);
    if (!result.ok) {
      setLastRefused(true);
      return;
    }
    setLastRefused(false);
    setSound.reset();
    setPlatforms.mutate(result.value);
  };

  const onSound = (enabled: boolean): void => {
    setLastRefused(false);
    setPlatforms.reset();
    setSound.mutate(enabled);
  };

  const retry = (): void => {
    void preferences.refetch();
  };

  return (
    <PageShell title="Configurações" top={<BackLink />}>
      <Card title="Minhas plataformas">
        {shownPlatforms === undefined ? (
          <PreferencesState failed={preferences.isError} onRetry={retry} />
        ) : (
          <>
            <div className="grid w-full gap-3 lg:grid-cols-2 lg:gap-x-12">
              {PLATFORM_CATALOG.map((platform) => (
                <Toggle
                  key={platform.key}
                  label={
                    <PlatformBadge
                      platform={platform.key}
                      name={platform.name}
                    />
                  }
                  checked={shownPlatforms.includes(platform.key)}
                  disabled={saving}
                  onChange={(on) => {
                    onPlatform(platform.key, on);
                  }}
                />
              ))}
            </div>
            {lastRefused ? (
              <Message tone="error">
                Mantenha pelo menos uma plataforma.
              </Message>
            ) : null}
            {setPlatforms.isError ? (
              <Message tone="error">{SAVE_FAILED}</Message>
            ) : null}
          </>
        )}
      </Card>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title="Som">
          {shownSound === undefined ? (
            <PreferencesState failed={preferences.isError} onRetry={retry} />
          ) : (
            <>
              <Toggle
                label="Som"
                checked={shownSound}
                disabled={saving}
                onChange={onSound}
              />
              {setSound.isError ? (
                <Message tone="error">{SAVE_FAILED}</Message>
              ) : null}
            </>
          )}
        </Card>
        <Card title="Dados">
          <RefreshAllButton />
          <Button variant="secondary" disabled>
            Importar <Badge>Em breve</Badge>
          </Button>
          <Button variant="secondary" disabled>
            Exportar <Badge>Em breve</Badge>
          </Button>
        </Card>
        <Card title="Conta">
          {signOut.isError ? (
            <Message tone="error">
              Não foi possível sair. Tente de novo.
            </Message>
          ) : null}
          <Button
            variant="danger"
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
      </div>
    </PageShell>
  );
}

/** S13, S16: refreshes every game; the progress is in the strip of the layout. */
function RefreshAllButton(): React.JSX.Element {
  const online = useOnline();
  const { status } = useRefreshAll();
  const start = useStartRefreshAll();
  const busy = status === 'starting' || status === 'running';
  const off = busy || !online;
  return (
    <Button
      variant="secondary"
      // Not `disabled`: the button keeps the focus while it runs (F17 S27).
      aria-disabled={off}
      onClick={() => {
        if (!off) start(null);
      }}
    >
      {busy ? 'Atualizando…' : 'Atualizar todos os jogos'}
    </Button>
  );
}

/** Preferences not available yet: being read, or the read failed. */
function PreferencesState({
  failed,
  onRetry,
}: {
  failed: boolean;
  onRetry: () => void;
}): React.JSX.Element {
  if (!failed) return <Message>Buscando suas preferências…</Message>;
  return (
    <>
      <Message tone="error">Não foi possível ler suas preferências.</Message>
      <Button variant="secondary" onClick={onRetry}>
        Tentar ler de novo
      </Button>
    </>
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
