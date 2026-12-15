import { Link, useLocation } from 'react-router';
import { MAIN_TABS, type MainTab } from './BottomNav';

/** Router state the tab screens pass when opening a secondary screen. */
export interface BackState {
  from: string;
}

/** The tab the screen was opened from (router state), or Backlog. */
export function originTab(state: unknown): MainTab {
  if (typeof state === 'object' && state !== null && 'from' in state) {
    const from = state.from;
    const tab = MAIN_TABS.find((item) => item.path === from);
    if (tab !== undefined) return tab;
  }
  return MAIN_TABS[0];
}

interface BackLinkProps {
  /** On the phone it sits over the blurred cover: text color, to read on any cover. */
  overCover?: boolean;
}

/** "Voltar" of the secondary screens: back to the tab they came from (S3, S4). */
export function BackLink({
  overCover = false,
}: BackLinkProps): React.JSX.Element {
  const location = useLocation();
  return (
    <Link
      to={originTab(location.state).path}
      className={`inline-flex items-center gap-1 self-start rounded-md py-1 pr-2 text-sm font-semibold text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${overCover ? 'max-lg:text-text' : ''}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M15 18l-6-6 6-6" />
      </svg>
      Voltar
    </Link>
  );
}
