import { monthStart } from '../dates';
import type { Result } from '../result';
import type { GameState, PreCompletionStatus } from './game';
import { monthInRange } from './month-range';
import type { BacklogStatus } from './new-game';

/**
 * Backlog actions (R19, spec 4.4): which ones each status offers and what each
 * one writes. Zerei and Desfazer Zerei are written by the database functions
 * (detalhe-jogo/TD-03); their patch here mirrors what those functions do.
 */
export type BacklogAction =
  | 'queue'
  | 'start'
  | 'complete'
  | 'abandon'
  | 'remove'
  | 'replay'
  | 'undo-completion';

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
  readonly preCompletionStatus?: PreCompletionStatus | null;
}

type BacklogFields = Pick<
  GameState,
  'backlogStatus' | 'preCompletionStatus' | 'abandonedMonth'
>;

/** R20: the status Zerei keeps, to go back to on Desfazer. */
function statusBeforeCompletion(
  game: Readonly<BacklogFields>,
): PreCompletionStatus | null {
  if (game.backlogStatus === null) return 'FORA';
  if (game.backlogStatus === 'ZERADO') return game.preCompletionStatus;
  return game.backlogStatus;
}

/**
 * R19, R22: the fields an action writes. `now` is the instant in UTC (ISO) and
 * `today` the local `YYYY-MM-DD`; `abandonedMonth` is the month Abandonei
 * picked (`YYYY-MM-01`, already validated by `validateAbandon`), the current
 * month when absent. `startedOn` is never cleared by an action.
 */
export function applyBacklogAction(
  game: Readonly<BacklogFields>,
  action: BacklogAction,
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
    case 'complete':
      return {
        backlogStatus: 'ZERADO',
        preCompletionStatus: statusBeforeCompletion(game),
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
    case 'undo-completion': {
      const previous = game.preCompletionStatus;
      return {
        backlogStatus: previous === 'FORA' ? null : previous,
        preCompletionStatus: null,
      };
    }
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
