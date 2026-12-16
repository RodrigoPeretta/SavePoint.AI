import { NavLink } from 'react-router';
import { Icon } from './icons';

/** The four tabs of the bottom navigation, in order (S1). No Painel before F11. */
export const MAIN_TABS = [
  { key: 'backlog', name: 'Backlog', path: '/' },
  { key: 'meus-jogos', name: 'Meus jogos', path: '/meus-jogos' },
  { key: 'de-olho', name: 'De olho', path: '/de-olho' },
  { key: 'zerados', name: 'Zerados', path: '/zerados' },
] as const;

export type MainTab = (typeof MAIN_TABS)[number];

/** The tab whose route is `pathname`, or `undefined` outside the tabs. */
export function tabForPath(pathname: string): MainTab | undefined {
  return MAIN_TABS.find((tab) => tab.path === pathname);
}

/**
 * Bottom navigation bar ("Navegação principal"), fixed at the bottom of the
 * tab screens on the phone (below 1024 px, F17 S5). The current tab carries `aria-current="page"` (S1).
 */
export function BottomNav(): React.JSX.Element {
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto flex w-full max-w-3xl">
        {MAIN_TABS.map((tab) => (
          <li key={tab.key} className="flex-1">
            <NavLink
              to={tab.path}
              end
              className="flex h-16 flex-col items-center justify-center gap-1 px-1 text-center text-xs font-semibold text-text-muted transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent aria-[current=page]:text-accent"
            >
              <Icon name={tab.key} />
              {tab.name}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
