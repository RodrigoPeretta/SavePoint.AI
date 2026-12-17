import type { Result } from '../result.js';
import { isDelay, UNKNOWN_ORIGIN } from './delay.js';
import type { GameState } from './game.js';
import { isGenreKey, type GenreKey } from './genres.js';
import { lockedAfterEdit, type LockableField } from './locks.js';
import { monthInRange } from './month-range.js';
import { HOURS_MAX } from './playtime.js';
import {
  releaseFromFields,
  sameRelease,
  type Release,
  type ReleaseFields,
  type ReleasePrecision,
} from './release.js';
import { parseHltbLink, parseMetacriticLink } from './source-links.js';
import { watchYearAfterRelease } from './watch-year.js';

/**
 * The "Editar" form of the detail (S4, S5; F06 S14): title, platform, release,
 * cover, category, start date, abandon month, critic score, play time and the
 * pages they come from, checked together; a manual save locks the lockable
 * fields whose value changed (R17). A date typed by hand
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
  /** As typed; `''` = the game has none. */
  readonly criticScore: string;
  readonly playtimeMainExtra: string;
  readonly playtimeMain: string;
  readonly metacriticLink: string;
  readonly hltbLink: string;
}

type SourceValues = Pick<
  GameState,
  | 'criticScore'
  | 'criticScoreOrigin'
  | 'metacriticSlug'
  | 'playtimeMain'
  | 'playtimeMainExtra'
  | 'playtimeOrigin'
  | 'hltbId'
>;

/** The fields to write. */
export interface GameEdit extends SourceValues {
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
  | 'month-out-of-range'
  | 'score-invalid'
  | 'playtime-main-extra-invalid'
  | 'playtime-main-invalid'
  | 'metacritic-link-invalid'
  | 'hltb-link-invalid';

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
> &
  SourceValues;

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

type TypedNumber = Result<number | null, 'invalid'>;

/** R38: a whole number from 0 to 100; `''` is no score. */
function scoreOf(typed: string): TypedNumber {
  const text = typed.trim();
  if (text === '') return { ok: true, value: null };
  return /^\d{1,3}$/.test(text) && Number(text) <= 100
    ? { ok: true, value: Number(text) }
    : { ok: false, reason: 'invalid' };
}

/** R38: from 0.1 to 9999.9 with one decimal place, comma or dot; `''` is no time. */
function hoursOf(typed: string): TypedNumber {
  const text = typed.trim();
  if (text === '') return { ok: true, value: null };
  const hours = /^\d+([.,]\d)?$/.test(text)
    ? Number(text.replace(',', '.'))
    : 0;
  return hours > 0 && hours <= HOURS_MAX
    ? { ok: true, value: hours }
    : { ok: false, reason: 'invalid' };
}

/** What the form has for the score and the time, already read. */
interface TypedSources {
  readonly platform: string;
  readonly criticScore: number | null;
  readonly metacriticSlug: string | null;
  readonly playtimeMain: number | null;
  readonly playtimeMainExtra: number | null;
  readonly hltbId: number | null;
}

type Locked<T> = T & { readonly lock: boolean };

/**
 * R17, R38: a score typed by hand stays, locked; one untouched that came from
 * Metacritic goes away with its page or its platform. Emptying it together with
 * a new page or platform asks for the new one, so it gets no lock.
 */
function editedScore(
  game: Readonly<EditState>,
  typed: TypedSources,
): Locked<Pick<GameState, 'criticScore' | 'criticScoreOrigin'>> {
  const newPage = typed.metacriticSlug !== game.metacriticSlug;
  const newPlatform = typed.platform !== game.platform;
  const { criticScore } = typed;
  if (criticScore !== game.criticScore) {
    const asksForNew =
      newPlatform || (newPage && typed.metacriticSlug !== null);
    return {
      criticScore,
      criticScoreOrigin: null,
      lock: criticScore !== null || !asksForNew,
    };
  }
  const gone =
    (newPage || newPlatform) &&
    game.criticScoreOrigin !== null &&
    !game.lockedFields.includes('score');
  return gone
    ? { criticScore: null, criticScoreOrigin: null, lock: false }
    : { criticScore, criticScoreOrigin: game.criticScoreOrigin, lock: false };
}

/**
 * R17, R36, R38: the same for the two times, which share the source and the
 * lock: one typed by hand makes both by hand. An untouched time of the old
 * HowLongToBeat page goes away with it even when the other was typed.
 */
function editedPlaytime(
  game: Readonly<EditState>,
  typed: TypedSources,
): Locked<
  Pick<GameState, 'playtimeMain' | 'playtimeMainExtra' | 'playtimeOrigin'>
> {
  const newPage = typed.hltbId !== game.hltbId;
  const gone =
    newPage &&
    game.playtimeOrigin === 'hltb' &&
    !game.lockedFields.includes('playtime');
  const mainTyped = typed.playtimeMain !== game.playtimeMain;
  const mainExtraTyped = typed.playtimeMainExtra !== game.playtimeMainExtra;
  const playtimeMain = gone && !mainTyped ? null : typed.playtimeMain;
  const playtimeMainExtra =
    gone && !mainExtraTyped ? null : typed.playtimeMainExtra;
  const empty = playtimeMain === null && playtimeMainExtra === null;
  const byHand = mainTyped || mainExtraTyped;
  return {
    playtimeMain,
    playtimeMainExtra,
    playtimeOrigin: byHand || empty ? null : game.playtimeOrigin,
    lock: byHand && !(empty && newPage && typed.hltbId !== null),
  };
}

/** F06 S15: the score or the time may come from elsewhere now, so the game is refreshed. */
export function changesSources(
  game: Readonly<Pick<GameState, 'platform' | 'metacriticSlug' | 'hltbId'>>,
  edit: Readonly<Pick<GameEdit, 'platform' | 'metacriticSlug' | 'hltbId'>>,
): boolean {
  return (
    edit.platform !== game.platform ||
    edit.metacriticSlug !== game.metacriticSlug ||
    edit.hltbId !== game.hltbId
  );
}

/**
 * S4, S5, R5, R17, R22, R29, R30, R38: the fields to write, or every refusal in form order.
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

  const score = scoreOf(form.criticScore);
  if (!score.ok) refusals.push('score-invalid');
  const mainExtra = hoursOf(form.playtimeMainExtra);
  if (!mainExtra.ok) refusals.push('playtime-main-extra-invalid');
  const main = hoursOf(form.playtimeMain);
  if (!main.ok) refusals.push('playtime-main-invalid');
  const metacritic = parseMetacriticLink(form.metacriticLink);
  if (!metacritic.ok) refusals.push('metacritic-link-invalid');
  const hltb = parseHltbLink(form.hltbLink);
  if (!hltb.ok) refusals.push('hltb-link-invalid');

  if (
    !release.ok ||
    !cover.ok ||
    !score.ok ||
    !mainExtra.ok ||
    !main.ok ||
    !metacritic.ok ||
    !hltb.ok ||
    refusals.length > 0
  ) {
    return { ok: false, reason: refusals };
  }
  const typed: TypedSources = {
    platform: form.platform,
    criticScore: score.value,
    metacriticSlug: metacritic.value,
    playtimeMain: main.value,
    playtimeMainExtra: mainExtra.value,
    hltbId: hltb.value,
  };
  const { lock: lockScore, ...scoreValues } = editedScore(game, typed);
  const { lock: lockPlaytime, ...timeValues } = editedPlaytime(game, typed);
  const locked: LockableField[] = [...game.lockedFields];
  if (lockScore) locked.push('score');
  if (lockPlaytime) locked.push('playtime');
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
      ...scoreValues,
      metacriticSlug: typed.metacriticSlug,
      ...timeValues,
      hltbId: typed.hltbId,
      releaseOrigin: dateChanged ? null : keptOrigin,
      releaseCountsAsDelay: delayAnswer !== 'fix',
      watchYear: watchYearAfterRelease(game, release.value, today),
      needsDelayAnswer:
        delayAnswer === undefined &&
        isDelay(game.release, release.value, today),
      startedOn: form.startedOn,
      abandonedMonth,
      lockedFields: lockedAfterEdit(game, edited, locked),
    },
  };
}
