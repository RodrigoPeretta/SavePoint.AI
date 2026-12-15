import { Outlet } from 'react-router';
import { useAccount } from '@/data/auth';
import { focusMainContent, MAIN_CONTENT_ID } from '@/lib/main-content';
import { SideNav } from '@/ui/SideNav';

/**
 * Layout route of every screen with a session (S2): the side navigation and
 * "Pular para o conteúdo" of the desktop layout, and the screen. It stays mounted
 * from one screen to the next. The layout changes at 1024 px by CSS only (S1).
 */
export function AppLayout(): React.JSX.Element {
  const account = useAccount();
  return (
    <div className="lg:flex">
      <a
        href={`#${MAIN_CONTENT_ID}`}
        onClick={(event) => {
          // Only the focus moves: a new history entry would lose the origin tab.
          event.preventDefault();
          focusMainContent();
        }}
        className="fixed top-2 left-2 z-50 hidden -translate-y-24 rounded-md bg-surface-raised px-4 py-2 text-sm font-semibold text-text shadow-card focus:translate-y-0 focus-visible:outline-2 focus-visible:outline-accent lg:block"
      >
        Pular para o conteúdo
      </a>
      <SideNav account={account} />
      <div className="min-w-0 flex-1">
        <Outlet />
      </div>
    </div>
  );
}
