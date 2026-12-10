import { createBrowserRouter, Navigate } from 'react-router';
import { HomePage } from '@/pages/home/HomePage';
import { LoginPage } from '@/pages/login/LoginPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';
import { RedirectIfSignedIn, RequireSession } from './RequireSession';

/**
 * Routes of the app (F01 S7): `/entrar` is public; everything else needs a
 * session. An unknown route goes to `/` (and from there to `/entrar` without a
 * session). Bottom navigation and the other tabs arrive in F02.
 */
export const router = createBrowserRouter([
  {
    path: '/entrar',
    element: (
      <RedirectIfSignedIn>
        <LoginPage />
      </RedirectIfSignedIn>
    ),
  },
  {
    path: '/',
    element: (
      <RequireSession>
        <HomePage />
      </RequireSession>
    ),
  },
  {
    path: '/configuracoes',
    element: (
      <RequireSession>
        <SettingsPage />
      </RequireSession>
    ),
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
