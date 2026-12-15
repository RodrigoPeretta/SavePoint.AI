import { Link, useLocation } from 'react-router';
import { Avatar } from './Avatar';
import { originTab, type BackState } from './BackLink';
import { MAIN_TABS, tabForPath, type MainTab } from './BottomNav';
import { Brand } from './Brand';
import { Icon } from './icons';

interface SideNavProps {
  account: { name: string; photoUrl: string | null };
}

const ITEM_CLASSES =
  'flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-sm font-semibold text-text-muted transition-colors hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent aria-[current]:bg-surface-raised aria-[current]:text-text';

/** `page` on the tab's own screen; `true` on a game opened from it (S3). */
function tabCurrent(
  tab: MainTab,
  pathname: string,
  origin: MainTab,
): 'page' | 'true' | undefined {
  if (tab.path === pathname) return 'page';
  return pathname.startsWith('/jogos/') && tab === origin ? 'true' : undefined;
}

/**
 * Side navigation of the desktop layout (S2 to S8): fixed height, below the
 * offline notice. In a low window the items scroll and Configurações stays in
 * place. Adicionar jogo and Configurações keep the tab to go back to (S4).
 */
export function SideNav({ account }: SideNavProps): React.JSX.Element {
  const location = useLocation();
  const { pathname } = location;
  const origin = tabForPath(pathname) ?? originTab(location.state);
  const back: BackState = { from: origin.path };

  return (
    <nav
      aria-label="Navegação lateral"
      className="sticky top-(--offline-notice-height) hidden h-[calc(100dvh-var(--offline-notice-height))] w-64 shrink-0 flex-col self-start border-r border-border bg-surface lg:flex"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <Brand />
        <div className="flex items-center gap-3 border-y border-border py-4">
          <Avatar name={account.name} photoUrl={account.photoUrl} />
          <span
            title={account.name}
            className="min-w-0 truncate text-sm font-semibold text-text"
          >
            {account.name}
          </span>
        </div>
        <Link
          to="/adicionar"
          state={back}
          aria-current={pathname === '/adicionar' ? 'page' : undefined}
          className="flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-accent px-3 py-2 text-sm font-semibold text-text-inverse transition-colors hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-[current]:bg-accent-strong"
        >
          <Icon name="add" className="h-4 w-4" />
          Adicionar jogo
        </Link>
        <ul className="flex flex-col gap-1">
          {MAIN_TABS.map((tab) => (
            <li key={tab.key}>
              <Link
                to={tab.path}
                aria-current={tabCurrent(tab, pathname, origin)}
                className={ITEM_CLASSES}
              >
                <Icon name={tab.key} />
                {tab.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="border-t border-border p-4">
        <Link
          to="/configuracoes"
          state={back}
          aria-current={pathname === '/configuracoes' ? 'page' : undefined}
          className={ITEM_CLASSES}
        >
          <Icon name="settings" />
          Configurações
        </Link>
      </div>
    </nav>
  );
}
