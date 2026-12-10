import { Link, useLocation } from 'react-router';
import { MAIN_TABS } from './BottomNav';

/** Router state the tab screens pass when opening a secondary screen. */
export interface BackState {
  from: string;
}

/** The tab the screen was opened from (router state), or Backlog. */
function backTarget(state: unknown): string {
  if (typeof state === 'object' && state !== null && 'from' in state) {
    const from = state.from;
    const tab = MAIN_TABS.find((item) => item.path === from);
    if (tab !== undefined) return tab.path;
  }
  return '/';
}

/** "Voltar" of the secondary screens: back to the tab they came from (S3, S4). */
export function BackLink(): React.JSX.Element {
  const location = useLocation();
  return (
    <Link
      to={backTarget(location.state)}
      className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-sm font-semibold text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
