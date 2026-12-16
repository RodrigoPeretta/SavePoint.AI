import { Link, useLocation } from 'react-router';
import { MAIN_TABS, type MainTab } from './BottomNav';

/** Router state the tab screens pass when opening a secondary screen. */
export interface BackState {
  from: string;
  /** Query string of the tab's address (its filters), to go back to the same view. */
  search?: string;
}

interface Origin {
  readonly tab: MainTab;
  readonly search: string;
}

/**
 * The tab the state names, with its filters; Backlog without them when it names
 * no known tab (the filters would belong to another screen).
 */
function readOrigin(state: unknown): Origin {
  if (typeof state === 'object' && state !== null && 'from' in state) {
    const from = state.from;
    const tab = MAIN_TABS.find((item) => item.path === from);
    if (tab !== undefined) {
      const search =
        'search' in state && typeof state.search === 'string'
          ? state.search
          : '';
      return { tab, search };
    }
  }
  return { tab: MAIN_TABS[0], search: '' };
}

/** The tab the screen was opened from (router state), or Backlog. */
export function originTab(state: unknown): MainTab {
  return readOrigin(state).tab;
}

interface BackLinkProps {
  /** On the phone it sits over the blurred cover: text color, to read on any cover. */
  overCover?: boolean;
}

/**
 * "Voltar" of the secondary screens: back to the tab they came from (S3, S4),
 * with the filters it had (F10 S6).
 */
export function BackLink({
  overCover = false,
}: BackLinkProps): React.JSX.Element {
  const { tab, search } = readOrigin(useLocation().state);
  return (
    <Link
      to={{ pathname: tab.path, search }}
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
