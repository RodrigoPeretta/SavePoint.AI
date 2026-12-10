import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router';
import { PageShell } from '@/ui/PageShell';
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
  const module = await import('@/pages/add-game/AddGamePage');
  return { default: module.AddGamePage };
});
const GamePage = lazy(async () => {
  const module = await import('@/pages/game/GamePage');
  return { default: module.GamePage };
});
const SettingsPage = lazy(async () => {
  const module = await import('@/pages/settings/SettingsPage');
  return { default: module.SettingsPage };
});

/** A whole screen loaded on demand, with "Carregando…" meanwhile. */
function Screen({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <Suspense
      fallback={
        <PageShell title="SavePoint">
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
 * (F01 S7, F02 S5). The four tabs share the tabs layout (bottom navigation,
 * "+", settings gear); Configurações, Adicionar jogo and the game detail
 * (`/jogos/:id`, provisional until F04) are secondary screens without them.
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
        <TabsLayout />
      </RequireSession>
    ),
    children: [
      { index: true, element: <HomePage /> },
      { path: 'meus-jogos', element: <MyGamesPage /> },
      { path: 'de-olho', element: <WatchingPage /> },
      { path: 'zerados', element: <CompletedPage /> },
    ],
  },
  {
    path: '/adicionar',
    element: (
      <RequireSession>
        <Screen>
          <AddGamePage />
        </Screen>
      </RequireSession>
    ),
  },
  {
    path: '/jogos/:id',
    element: (
      <RequireSession>
        <Screen>
          <GamePage />
        </Screen>
      </RequireSession>
    ),
  },
  {
    path: '/configuracoes',
    element: (
      <RequireSession>
        <Screen>
          <SettingsPage />
        </Screen>
      </RequireSession>
    ),
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
