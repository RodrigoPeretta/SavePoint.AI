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
  readonly createdAt: string;
}
