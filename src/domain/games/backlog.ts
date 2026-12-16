import { monthStart } from '../dates.js';
import type { Result } from '../result.js';
import type { GameState } from './game.js';
import { monthInRange } from './month-range.js';
import type { BacklogStatus } from './new-game.js';

/**
 * Backlog actions (R19, spec 4.4): which ones each status offers and what each
 * one writes. Zerei and Desfazer Zerei are written only by the database
 * functions `complete_game` and `undo_completion` (detalhe-jogo/TD-03), so
 * they have no patch here: the rule of the status before Zerei lives in SQL.
 */
export type BacklogAction =
  | 'queue'
  | 'start'
  | 'complete'
  | 'abandon'
  | 'remove'
  | 'replay'
  | 'undo-completion';

/** The actions written as a patch of the game (all but Zerei and Desfazer Zerei). */
export type PatchBacklogAction = Exclude<
  BacklogAction,
  'complete' | 'undo-completion'
>;

const OFFERED: Record<BacklogStatus | 'FORA', readonly BacklogAction[]> = {
  FORA: ['queue', 'start', 'complete'],
  NA_FILA: ['start', 'complete', 'abandon', 'remove'],
  JOGANDO: ['complete', 'abandon', 'remove'],
  ZERADO: ['replay', 'undo-completion'],
  ABANDONADO: ['queue', 'start', 'complete', 'remove'],
};

/** R19: the actions a status offers, in the order of spec 4.4. */
export function availableActions(
  status: BacklogStatus | null,
): BacklogAction[] {
  return [...OFFERED[status ?? 'FORA']];
}

/** The fields an action writes; the ones it does not name stay as they are. */
export interface BacklogPatch {
  readonly backlogStatus?: BacklogStatus | null;
  readonly backlogAddedAt?: string | null;
  readonly startedOn?: string | null;
  readonly abandonedMonth?: string | null;
  readonly preCompletionStatus?: null;
}

type BacklogFields = Pick<
  GameState,
  'backlogStatus' | 'preCompletionStatus' | 'abandonedMonth'
>;

/**
 * R19, R22: the fields an action writes. `now` is the instant in UTC (ISO) and
 * `today` the local `YYYY-MM-DD`; `abandonedMonth` is the month Abandonei
 * picked (`YYYY-MM-01`, already validated by `validateAbandon`), the current
 * month when absent. `startedOn` is never cleared by an action. No patch
 * action depends on the current fields; `_game` keeps the call shape.
 */
export function applyBacklogAction(
  _game: Readonly<BacklogFields>,
  action: PatchBacklogAction,
  now: string,
  today: string,
  abandonedMonth?: string,
): BacklogPatch {
  switch (action) {
    case 'queue':
      return {
        backlogStatus: 'NA_FILA',
        backlogAddedAt: now,
        abandonedMonth: null,
      };
    case 'start':
      return {
        backlogStatus: 'JOGANDO',
        startedOn: today,
        abandonedMonth: null,
      };
    case 'replay':
      return {
        backlogStatus: 'JOGANDO',
        startedOn: today,
        abandonedMonth: null,
        preCompletionStatus: null,
      };
    case 'abandon':
      return {
        backlogStatus: 'ABANDONADO',
        abandonedMonth: abandonedMonth ?? monthStart(today),
      };
    case 'remove':
      return {
        backlogStatus: null,
        backlogAddedAt: null,
        abandonedMonth: null,
      };
    default:
      // Zerei and Desfazer Zerei reach here only past the type (TD-03).
      throw new Error(`not a patch action: ${String(action)}`);
  }
}

/**
 * R22: the month of Abandonei (`YYYY-MM`, or `null` = not chosen, which is the
 * current month), between jan/1970 and the current month, as `YYYY-MM-01`.
 */
export function validateAbandon(
  month: string | null,
  today: string,
): Result<string, 'month-out-of-range'> {
  if (month === null) return { ok: true, value: monthStart(today) };
  return monthInRange(month, today);
}
