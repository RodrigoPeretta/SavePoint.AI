import { Suspense } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import type { BackState } from '@/ui/BackLink';
import { BottomNav, MAIN_TABS, tabForPath } from '@/ui/BottomNav';
import { FloatingActionButton } from '@/ui/FloatingActionButton';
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
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    </Link>
  );
}

/**
 * Layout route of the four tabs (S1-S4): header with the tab title and the
 * settings gear, the tab page, the "+" and the bottom navigation. `data-tab`
 * picks the background gradient of the tab (S7, tokens in theme.css).
 */
export function TabsLayout(): React.JSX.Element {
  const { pathname } = useLocation();
  const tab = tabForPath(pathname) ?? MAIN_TABS[0];
  const back: BackState = { from: tab.path };

  return (
    <div data-tab={tab.key} className="min-h-dvh">
      <PageShell
        title={tab.name}
        headerAction={<SettingsLink from={tab.path} />}
      >
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
        {/* Room for the "+" and the fixed bottom navigation. */}
        <div aria-hidden="true" className="h-36 shrink-0" />
      </PageShell>
      <FloatingActionButton to="/adicionar" label="Adicionar jogo" state={back}>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-7 w-7"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
      </FloatingActionButton>
      <BottomNav />
    </div>
  );
}
