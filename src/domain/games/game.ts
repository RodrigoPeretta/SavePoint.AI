import type { LockableField } from './locks.js';
import type {
  BacklogStatus,
  Ownership,
  SubscriptionService,
} from './new-game.js';
import type { Release } from './release.js';

/**
 * A saved game as the F04 rules read it (spec 4.3): the camelCase shape of the
 * collection. The data layer's `Game` is this shape; the domain never imports it.
 */

/** Backlog status before Zerei; `FORA` = out of the backlog (R20, R21). */
type PreCompletionStatus = 'FORA' | 'NA_FILA' | 'JOGANDO' | 'ABANDONADO';

/** One completion of the game (R20), newest first in `GameState.completions`. */
export interface Completion {
  readonly id: string;
  /** First day of the month, `YYYY-MM-01`. */
  readonly completedMonth: string;
  readonly rating: number | null;
  readonly comment: string | null;
  readonly createdAt: string;
}

/** One entry of the release history (R13), oldest first in `GameState.releaseHistory`. */
export interface ReleaseHistoryEntry {
  readonly id: string;
  readonly release: Release;
  /** Instant the entry was recorded (UTC, ISO). */
  readonly recordedAt: string;
  /** `false` = never a delay (R28, R29); `true` = a delay if R14 says so. */
  readonly countsAsDelay: boolean;
}

export interface GameState {
  readonly id: string;
  readonly title: string;
  /** Catalog key; kept as stored even if the catalog no longer has it. */
  readonly platform: string;
  readonly igdbId: number | null;
  readonly coverUrl: string | null;
  readonly release: Release;
  readonly ownership: Ownership;
  readonly subscriptionService: SubscriptionService | null;
  readonly subscriptionServiceName: string | null;
  readonly subscriptionEndsOn: string | null;
  readonly watchYear: number | null;
  readonly purchasePlanned: boolean | null;
  readonly purchasedOn: string | null;
  readonly backlogStatus: BacklogStatus | null;
  readonly backlogAddedAt: string | null;
  readonly categoryGenre: string | null;
  readonly accountCategoryId: string | null;
  readonly lockedFields: readonly LockableField[];
  readonly startedOn: string | null;
  readonly abandonedMonth: string | null;
  readonly preCompletionStatus: PreCompletionStatus | null;
  readonly completions: readonly Completion[];
  /** Last time a source answered (UTC, ISO); `null` = never refreshed. */
  readonly refreshedAt: string | null;
  /** Sources that failed in the last refresh ("Atualização parcial"). */
  readonly failedSources: readonly string[];
  /**
   * Where the release date came from (R27, R28): a region key of
   * `igdb-release.ts`, `null` = typed by hand or no source date, `unknown` =
   * not recorded.
   */
  readonly releaseOrigin: string | null;
  /** Score of the critics, 0 to 100 (R35, R38). */
  readonly criticScore: number | null;
  /** `overall` = the score of the whole page; `null` = typed by hand or no score. */
  readonly criticScoreOrigin: 'platform' | 'overall' | null;
  /** The game's page on Metacritic (R37). */
  readonly metacriticSlug: string | null;
  /** Hours, with one decimal place; both from the same source (R36). */
  readonly playtimeMain: number | null;
  readonly playtimeMainExtra: number | null;
  /** `null` = typed by hand or no time. */
  readonly playtimeOrigin: 'hltb' | 'igdb' | null;
  /** The game's page on HowLongToBeat (R37). */
  readonly hltbId: number | null;
  readonly releaseHistory: readonly ReleaseHistoryEntry[];
  readonly createdAt: string;
}
