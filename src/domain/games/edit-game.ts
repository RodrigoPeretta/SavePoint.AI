import type { Result } from '../result.js';
import { isDelay, UNKNOWN_ORIGIN } from './delay.js';
import type { GameState } from './game.js';
import { isGenreKey, type GenreKey } from './genres.js';
import { lockedAfterEdit, type LockableField } from './locks.js';
import { monthInRange } from './month-range.js';
import {
  releaseFromFields,
  sameRelease,
  type Release,
  type ReleaseFields,
  type ReleasePrecision,
} from './release.js';
import { watchYearAfterRelease } from './watch-year.js';

/**
 * The "Editar" form of the detail (S4, S5): title, platform, release, cover,
 * category, start date and abandon month, checked together; a manual save
 * locks the lockable fields whose value changed (R17). A date typed by hand
 * that would count as a delay needs an answer before it is saved (R29).
 */

const EDIT_TITLE_MAX = 200;
const COVER_URL_MAX = 500;

/** The form as typed. */
export interface GameEditForm {
  readonly title: string;
  readonly platform: string;
  readonly precision: ReleasePrecision | null;
  readonly releaseFields: ReleaseFields;
  /** The typed link; `''` = no cover. */
  readonly coverUrl: string;
  readonly categoryGenre: string | null;
  readonly accountCategoryId: string | null;
  /** `YYYY-MM-DD`, or `null` when empty. */
  readonly startedOn: string | null;
  /** `YYYY-MM`, or `null` when not chosen (the stored month stays). */
  readonly abandonedMonth: string | null;
}

/** The fields to write. */
export interface GameEdit {
  readonly title: string;
  readonly platform: string;
  readonly release: Release;
  /** `null` = typed by hand; `unknown` = kept across a platform change (S20). */
  readonly releaseOrigin: string | null;
  /** `false` only when the change was a correction (R29). */
  readonly releaseCountsAsDelay: boolean;
  /** R30: the list year follows the release. */
  readonly watchYear: number | null;
  readonly coverUrl: string | null;
  readonly categoryGenre: GenreKey | null;
  readonly accountCategoryId: string | null;
  readonly startedOn: string | null;
  readonly abandonedMonth: string | null;
  readonly lockedFields: LockableField[];
}

/** The answer to "Foi adiado ou é correção?" (R29). */
export type DelayAnswer = 'delay' | 'fix';

interface ValidGameEdit extends GameEdit {
  /** The change would count as a delay and has no answer yet: ask before saving. */
  readonly needsDelayAnswer: boolean;
}

export type EditRefusal =
  | 'title-required'
  | 'title-too-long'
  | 'release-required'
  | 'release-year-out-of-range'
  | 'cover-invalid'
  | 'platform-not-allowed'
  | 'started-on-future'
  | 'category-required'
  | 'month-out-of-range';

type EditState = Pick<
  GameState,
  | 'platform'
  | 'release'
  | 'releaseOrigin'
  | 'ownership'
  | 'watchYear'
  | 'coverUrl'
  | 'categoryGenre'
  | 'accountCategoryId'
  | 'lockedFields'
  | 'backlogStatus'
  | 'abandonedMonth'
>;

/** S4: an `https://` link of up to 500 characters; `''` is no cover. */
function coverOf(typed: string): Result<string | null, 'cover-invalid'> {
  const link = typed.trim();
  if (link === '') return { ok: true, value: null };
  if (
    !link.startsWith('https://') ||
    link.length > COVER_URL_MAX ||
    !URL.canParse(link)
  ) {
    return { ok: false, reason: 'cover-invalid' };
  }
  return { ok: true, value: link };
}

/**
 * S4, S5, R5, R17, R22, R29, R30: the fields to write, or every refusal in form order.
 * The platform may be one of Minhas plataformas or the game's own (even if
 * removed, R5). The abandon month is edited only while Abandonado.
 */
export function validateGameEdit(
  game: Readonly<EditState>,
  form: Readonly<GameEditForm>,
  myPlatforms: readonly string[],
  today: string,
  delayAnswer?: DelayAnswer,
): Result<ValidGameEdit, EditRefusal[]> {
  const refusals: EditRefusal[] = [];

  const title = form.title.trim();
  const titleLength = Array.from(title).length;
  if (titleLength === 0) refusals.push('title-required');
  else if (titleLength > EDIT_TITLE_MAX) refusals.push('title-too-long');

  const release = releaseFromFields(form.precision, form.releaseFields, today);
  if (!release.ok) refusals.push(release.reason);

  const cover = coverOf(form.coverUrl);
  if (!cover.ok) refusals.push(cover.reason);

  if (form.platform !== game.platform && !myPlatforms.includes(form.platform)) {
    refusals.push('platform-not-allowed');
  }

  if (form.startedOn !== null && form.startedOn > today) {
    refusals.push('started-on-future');
  }

  const categoryGenre =
    form.categoryGenre !== null && isGenreKey(form.categoryGenre)
      ? form.categoryGenre
      : null;
  const accountCategoryId =
    categoryGenre === null ? form.accountCategoryId : null;
  if (categoryGenre === null && accountCategoryId === null) {
    refusals.push('category-required');
  }

  let abandonedMonth = game.abandonedMonth;
  if (game.backlogStatus === 'ABANDONADO' && form.abandonedMonth !== null) {
    const month = monthInRange(form.abandonedMonth, today);
    if (month.ok) abandonedMonth = month.value;
    else refusals.push(month.reason);
  }

  if (!release.ok || !cover.ok || refusals.length > 0) {
    return { ok: false, reason: refusals };
  }
  const edited = {
    release: release.value,
    coverUrl: cover.value,
    categoryGenre,
    accountCategoryId,
  };
  const dateChanged = !sameRelease(game.release, release.value);
  const keptOrigin =
    form.platform === game.platform ? game.releaseOrigin : UNKNOWN_ORIGIN;
  return {
    ok: true,
    value: {
      title,
      platform: form.platform,
      ...edited,
      releaseOrigin: dateChanged ? null : keptOrigin,
      releaseCountsAsDelay: delayAnswer !== 'fix',
      watchYear: watchYearAfterRelease(game, release.value, today),
      needsDelayAnswer:
        delayAnswer === undefined &&
        isDelay(game.release, release.value, today),
      startedOn: form.startedOn,
      abandonedMonth,
      lockedFields: lockedAfterEdit(game, edited, game.lockedFields),
    },
  };
}
