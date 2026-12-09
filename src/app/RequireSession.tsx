import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { returnErrorSearch, useSessionState } from '@/data/auth';
import { Message } from '@/ui/Message';

interface GuardProps {
  children: ReactNode;
}

/** Shown while the stored session is restored: never the entry screen (S12). */
function Restoring(): React.JSX.Element {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col justify-center px-4">
      <Message>Carregando…</Message>
    </div>
  );
}

/**
 * Protected route (S7): with a session shows the page; without one (or with an
 * expired one) goes to `/entrar`, keeping the OAuth error parameters so the entry
 * screen can show the message (S9, S13).
 */
export function RequireSession({ children }: GuardProps): React.JSX.Element {
  const session = useSessionState();
  const location = useLocation();

  if (session.status === 'restoring') return <Restoring />;
  if (session.status === 'signed-in') return <>{children}</>;
  return (
    <Navigate
      to={{ pathname: '/entrar', search: returnErrorSearch(location.search) }}
      replace
    />
  );
}

/** Public-only route (`/entrar`): with a session goes to the app (S7). */
export function RedirectIfSignedIn({
  children,
}: GuardProps): React.JSX.Element {
  const session = useSessionState();

  if (session.status === 'restoring') return <Restoring />;
  if (session.status === 'signed-in') return <Navigate to="/" replace />;
  return <>{children}</>;
}
