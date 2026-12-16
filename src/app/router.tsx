import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router';
import { BackLink } from '@/ui/BackLink';
import { PageShell } from '@/ui/PageShell';
import { AppLayout } from './AppLayout';
import { Loading } from './Loading';
import { RedirectIfSignedIn, RequireSession } from './RequireSession';
import { TabsLayout } from './TabsLayout';

// Pages load on demand (S6, TD-F01-01): each one is its own chunk.
const LoginPage = lazy(async () => {
  const module = await import('@/pages/login/LoginPage');
  return { default: module.LoginPage };
});
const HomePage = lazy(async () => {
  const module = await import('@/pages/home/HomePage');
  return { default: module.HomePage };
});
const MyGamesPage = lazy(async () => {
  const module = await import('@/pages/my-games/MyGamesPage');
  return { default: module.MyGamesPage };
});
const WatchingPage = lazy(async () => {
  const module = await import('@/pages/watching/WatchingPage');
  return { default: module.WatchingPage };
});
const CompletedPage = lazy(async () => {
  const module = await import('@/pages/completed/CompletedPage');
  return { default: module.CompletedPage };
});
const AddGamePage = lazy(async () => {
  const module = await import('@/pages/games/AddGamePage');
  return { default: module.AddGamePage };
});
const GamePage = lazy(async () => {
  const module = await import('@/pages/games/GamePage');
  return { default: module.GamePage };
});
const SettingsPage = lazy(async () => {
  const module = await import('@/pages/settings/SettingsPage');
  return { default: module.SettingsPage };
});

/** A whole screen loaded on demand, with "Carregando…" meanwhile. */
function Screen({
  children,
  top,
  titleFont,
}: {
  children: ReactNode;
  /** Row above the title while it loads ("Voltar" of the secondary screens). */
  top?: ReactNode;
  /** Font of the screen's own title, so it does not change when the screen arrives (F17 S30). */
  titleFont?: 'pixel' | 'display';
}): React.JSX.Element {
  return (
    <Suspense
      fallback={
        <PageShell title="SavePoint" titleFont={titleFont} top={top}>
          <Loading />
        </PageShell>
      }
    >
      {children}
    </Suspense>
  );
}

/**
 * Routes of the app. `/entrar` is public; everything else needs a session
 * (F01 S7, F02 S5) and shares the app layout (side navigation on the desktop,
 * F17 S2). The four tabs add the tabs layout (bottom navigation, "+" and settings
 * gear on the phone); Configurações, Adicionar jogo and the game detail
 * (`/jogos/:id`, F04) are secondary screens without it.
 * An unknown route (including `/painel`) goes to `/`.
 */
export const router = createBrowserRouter([
  {
    path: '/entrar',
    element: (
      <RedirectIfSignedIn>
        <Screen>
          <LoginPage />
        </Screen>
      </RedirectIfSignedIn>
    ),
  },
  {
    path: '/',
    element: (
      <RequireSession>
        <AppLayout />
      </RequireSession>
    ),
    children: [
      {
        element: <TabsLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'meus-jogos', element: <MyGamesPage /> },
          { path: 'de-olho', element: <WatchingPage /> },
          { path: 'zerados', element: <CompletedPage /> },
        ],
      },
      {
        path: 'adicionar',
        element: (
          <Screen top={<BackLink />}>
            <AddGamePage />
          </Screen>
        ),
      },
      {
        path: 'jogos/:id',
        element: (
          <Screen top={<BackLink />} titleFont="display">
            <GamePage />
          </Screen>
        ),
      },
      {
        path: 'configuracoes',
        element: (
          <Screen top={<BackLink />}>
            <SettingsPage />
          </Screen>
        ),
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
