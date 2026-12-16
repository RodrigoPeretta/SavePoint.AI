import { Suspense } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import type { BackState } from '@/ui/BackLink';
import { BottomNav, MAIN_TABS, tabForPath } from '@/ui/BottomNav';
import { Brand } from '@/ui/Brand';
import { FloatingActionButton } from '@/ui/FloatingActionButton';
import { Icon } from '@/ui/icons';
import { PageShell } from '@/ui/PageShell';
import { Loading } from './Loading';

/** Settings gear of the tab header (S4): opens `/configuracoes`. */
function SettingsLink({ from }: { from: string }): React.JSX.Element {
  return (
    <Link
      to="/configuracoes"
      state={{ from } satisfies BackState}
      aria-label="Configurações"
      title="Configurações"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <Icon name="settings" className="h-6 w-6" />
    </Link>
  );
}

/**
 * Layout route of the four tabs (S1-S4), inside AppLayout. `data-tab` picks the
 * background gradient of the tab (S7, tokens in theme.css). The logo row, the "+"
 * and the bottom navigation are the phone layout: on the desktop the side
 * navigation takes their place (F17 S2, S5).
 */
export function TabsLayout(): React.JSX.Element {
  const { pathname } = useLocation();
  const tab = tabForPath(pathname) ?? MAIN_TABS[0];
  const back: BackState = { from: tab.path };

  return (
    <div data-tab={tab.key} className="min-h-dvh">
      <PageShell
        title={tab.name}
        top={
          <div className="flex items-center justify-between gap-4 lg:hidden">
            <Brand />
            <SettingsLink from={tab.path} />
          </div>
        }
      >
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
        {/* Room for the "+" and the fixed bottom navigation. */}
        <div aria-hidden="true" className="h-36 shrink-0 lg:hidden" />
      </PageShell>
      <FloatingActionButton to="/adicionar" label="Adicionar jogo" state={back}>
        <Icon name="add" className="h-7 w-7" />
      </FloatingActionButton>
      <BottomNav />
    </div>
  );
}
