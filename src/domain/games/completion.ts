import { monthStart } from '../dates.js';
import type { Result } from '../result.js';
import { monthInRange } from './month-range.js';
import type { BacklogStatus } from './new-game.js';

/**
 * Zerei and the editing of a completion (R20): month between jan/1970 and the
 * current month (default: the current month), optional whole rating 0 to 10
 * and optional comment of 1 to 140 characters after trimming. Above 140 the
 * comment is refused, never cut.
 */

export const COMMENT_MAX = 140;
export const RATING_MAX = 10;

export interface CompletionForm {
  /** `YYYY-MM`, or `null` when not chosen (the current month). */
  readonly month: string | null;
  readonly rating: number | null;
  /** The text as typed. */
  readonly comment: string;
}

export interface CompletionInput {
  /** `YYYY-MM-01`. */
  readonly month: string;
  readonly rating: number | null;
  /** Trimmed; `null` when blank. */
  readonly comment: string | null;
}

export type CompletionRefusal =
  'month-out-of-range' | 'rating-invalid' | 'comment-too-long';

/** Characters as the database counts them (code points, `char_length`). */
export function commentLength(comment: string): number {
  return Array.from(comment.trim()).length;
}

/** R20: the month Zerei starts at: the current month of the device. */
export function defaultCompletionMonth(today: string): string {
  return monthStart(today);
}

/** R20: the completion to save, or the first reason it cannot be saved. */
export function validateCompletion(
  form: Readonly<CompletionForm>,
  today: string,
): Result<CompletionInput, CompletionRefusal> {
  const month =
    form.month === null
      ? ({ ok: true, value: defaultCompletionMonth(today) } as const)
      : monthInRange(form.month, today);
  if (!month.ok) return month;
  const { rating } = form;
  if (
    rating !== null &&
    (!Number.isInteger(rating) || rating < 0 || rating > RATING_MAX)
  ) {
    return { ok: false, reason: 'rating-invalid' };
  }
  if (commentLength(form.comment) > COMMENT_MAX) {
    return { ok: false, reason: 'comment-too-long' };
  }
  const comment = form.comment.trim();
  return {
    ok: true,
    value: {
      month: month.value,
      rating,
      comment: comment === '' ? null : comment,
    },
  };
}

/** R21: Desfazer Zerei is offered only for a game in Zerado. */
export function canUndoCompletion(status: BacklogStatus | null): boolean {
  return status === 'ZERADO';
}
