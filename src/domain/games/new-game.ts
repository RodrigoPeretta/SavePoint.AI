import { yearOf } from '../dates.js';
import type { PlatformKey } from '../platforms/catalog.js';
import type { Result } from '../result.js';
import type { GenreKey } from './genres.js';
import type { LockableField } from './locks.js';
import { releaseYear, validateRelease, type Release } from './release.js';

/**
 * A game about to be saved (R7 to R10, spec 4.3 "NewGame -> linha de games").
 * The destination picked on the form decides ownership, backlog and the
 * purchase or watch-list fields. `today` always comes from `localToday()`.
 */
export type Destination = 'watch' | 'owned' | 'subscription' | 'backlog';

export type Ownership = 'DE_OLHO' | 'COMPRADO' | 'ASSINATURA' | 'NAO_TENHO';

export type BacklogOwnership = 'COMPRADO' | 'ASSINATURA' | 'NAO_TENHO';

export type BacklogStatus = 'NA_FILA' | 'JOGANDO' | 'ZERADO' | 'ABANDONADO';

export type SubscriptionService = 'PS_PLUS' | 'GAME_PASS' | 'NSO' | 'OUTRO';

export const SUBSCRIPTION_SERVICES: readonly {
  readonly key: SubscriptionService;
  readonly name: string;
}[] = [
  { key: 'PS_PLUS', name: 'PS Plus' },
  { key: 'GAME_PASS', name: 'Game Pass' },
  { key: 'NSO', name: 'NSO' },
  { key: 'OUTRO', name: 'Outro' },
];

export interface NewGameInput {
  readonly title: string;
  readonly platform: PlatformKey | null;
  readonly igdbId: number | null;
  readonly coverUrl: string | null;
  readonly release: Release | null;
  /** Where the release came from (R27); `null` when typed by hand. */
  readonly releaseOrigin: string | null;
  readonly categoryGenre: GenreKey | null;
  readonly accountCategoryId: string | null;
  /** The category IGDB suggests (R11); `null` when it suggests none. */
  readonly suggestedGenre: GenreKey | null;
  readonly destination: Destination | null;
  /** De olho: the year typed by the user; the R7 default when absent. */
  readonly watchYear?: number | null;
  readonly service?: SubscriptionService | null;
  readonly serviceName?: string | null;
  /** Backlog: the ownership picked; Comprado when absent (R10). */
  readonly backlogOwnership?: BacklogOwnership | null;
}

export interface NewGame {
  readonly title: string;
  readonly platform: PlatformKey;
  readonly igdbId: number | null;
  readonly coverUrl: string | null;
  readonly release: Release;
  readonly releaseOrigin: string | null;
  readonly categoryGenre: GenreKey | null;
  readonly accountCategoryId: string | null;
  readonly lockedFields: readonly LockableField[];
  readonly ownership: Ownership;
  readonly backlogStatus: BacklogStatus | null;
  readonly watchYear: number | null;
  readonly purchasePlanned: boolean | null;
  readonly purchasedOn: string | null;
  readonly subscriptionService: SubscriptionService | null;
  readonly subscriptionServiceName: string | null;
}

export type NewGameRefusal =
  | 'title-required'
  | 'title-too-long'
  | 'platform-required'
  | 'release-required'
  | 'release-invalid'
  | 'category-required'
  | 'destination-required'
  | 'service-required'
  | 'service-name-required'
  | 'watch-year-out-of-range';

const TITLE_MAX = 200;
const SERVICE_NAME_MAX = 40;
export const WATCH_YEAR_MIN = 2000;
/** How many years after the current one the watch-list year may be. */
export const WATCH_YEAR_AHEAD = 10;

/** R7: the watch-list year: the release year, or the year after today's when unknown. */
export function defaultWatchYear(
  release: Readonly<Release> | null,
  today: string,
): number {
  return (release === null ? null : releaseYear(release)) ?? yearOf(today) + 1;
}

interface OwnershipFields {
  readonly ownership: Ownership;
  readonly backlogStatus: BacklogStatus | null;
  readonly watchYear: number | null;
  readonly purchasePlanned: boolean | null;
  readonly purchasedOn: string | null;
  readonly subscriptionService: SubscriptionService | null;
  readonly subscriptionServiceName: string | null;
}

const NO_FIELDS = {
  backlogStatus: null,
  watchYear: null,
  purchasePlanned: null,
  purchasedOn: null,
  subscriptionService: null,
  subscriptionServiceName: null,
} as const;

/** What a form holds for a subscription (R9). */
export interface SubscriptionInput {
  readonly service?: SubscriptionService | null;
  readonly serviceName?: string | null;
}

/** R7: whether a watch-list year is between 2000 and the current year + 10. */
export function watchYearInRange(year: number, today: string): boolean {
  return (
    Number.isInteger(year) &&
    year >= WATCH_YEAR_MIN &&
    year <= yearOf(today) + WATCH_YEAR_AHEAD
  );
}

/** R9: the subscription service, and the name when it is Outro. */
export function subscription(
  input: Readonly<SubscriptionInput>,
): Result<
  Pick<OwnershipFields, 'subscriptionService' | 'subscriptionServiceName'>,
  'service-required' | 'service-name-required'
> {
  const service = input.service ?? null;
  if (service === null) return { ok: false, reason: 'service-required' };
  if (service !== 'OUTRO') {
    return {
      ok: true,
      value: { subscriptionService: service, subscriptionServiceName: null },
    };
  }
  const name = (input.serviceName ?? '').trim();
  if (name.length === 0 || name.length > SERVICE_NAME_MAX) {
    return { ok: false, reason: 'service-name-required' };
  }
  return {
    ok: true,
    value: { subscriptionService: 'OUTRO', subscriptionServiceName: name },
  };
}

function ownershipFields(
  input: Readonly<NewGameInput>,
  destination: Destination,
  release: Release,
  today: string,
): Result<OwnershipFields, NewGameRefusal> {
  const bought = {
    ownership: 'COMPRADO',
    purchasePlanned: false,
    purchasedOn: today,
  } as const;
  switch (destination) {
    case 'watch': {
      const year = input.watchYear ?? defaultWatchYear(release, today);
      if (!watchYearInRange(year, today)) {
        return { ok: false, reason: 'watch-year-out-of-range' };
      }
      return {
        ok: true,
        value: { ...NO_FIELDS, ownership: 'DE_OLHO', watchYear: year },
      };
    }
    case 'owned':
      return { ok: true, value: { ...NO_FIELDS, ...bought } };
    case 'subscription': {
      const service = subscription(input);
      if (!service.ok) return service;
      return {
        ok: true,
        value: { ...NO_FIELDS, ownership: 'ASSINATURA', ...service.value },
      };
    }
    case 'backlog': {
      const owned = input.backlogOwnership ?? 'COMPRADO';
      const queued = { ...NO_FIELDS, backlogStatus: 'NA_FILA' } as const;
      if (owned === 'COMPRADO') {
        return { ok: true, value: { ...queued, ...bought } };
      }
      if (owned === 'NAO_TENHO') {
        return { ok: true, value: { ...queued, ownership: 'NAO_TENHO' } };
      }
      const service = subscription(input);
      if (!service.ok) return service;
      return {
        ok: true,
        value: { ...queued, ownership: 'ASSINATURA', ...service.value },
      };
    }
  }
}

/**
 * R31: a game from IGDB saved with a category other than the suggested one (or
 * with no suggestion) starts with the category locked, so the refresh keeps it.
 */
function initialLocks(input: Readonly<NewGameInput>): LockableField[] {
  const { igdbId, categoryGenre, suggestedGenre } = input;
  const suggested = categoryGenre !== null && categoryGenre === suggestedGenre;
  return igdbId === null || suggested ? [] : ['category'];
}

interface Evaluation {
  readonly refusals: NewGameRefusal[];
  readonly game: NewGame | null;
}

function evaluate(input: Readonly<NewGameInput>, today: string): Evaluation {
  const refusals: NewGameRefusal[] = [];
  const title = input.title.trim();
  if (title.length === 0) refusals.push('title-required');
  else if (title.length > TITLE_MAX) refusals.push('title-too-long');
  const { platform } = input;
  if (platform === null) refusals.push('platform-required');
  const release =
    input.release === null ? null : validateRelease(input.release);
  if (release === null) refusals.push('release-required');
  else if (!release.ok) refusals.push(release.reason);
  if (input.categoryGenre === null && input.accountCategoryId === null) {
    refusals.push('category-required');
  }
  const validRelease: Release =
    release?.ok === true ? release.value : { precision: 'tbd', date: null };
  const fields =
    input.destination === null
      ? null
      : ownershipFields(input, input.destination, validRelease, today);
  if (fields === null) refusals.push('destination-required');
  else if (!fields.ok) refusals.push(fields.reason);

  if (refusals.length > 0 || platform === null || fields?.ok !== true) {
    return { refusals, game: null };
  }
  return {
    refusals,
    game: {
      title,
      platform,
      igdbId: input.igdbId,
      coverUrl: input.coverUrl,
      release: validRelease,
      releaseOrigin: input.releaseOrigin,
      categoryGenre: input.categoryGenre,
      accountCategoryId:
        input.categoryGenre === null ? input.accountCategoryId : null,
      lockedFields: initialLocks(input),
      ...fields.value,
    },
  };
}

/**
 * Every reason the input cannot be saved yet, in form order (title, platform,
 * release, category, destination and its fields). Empty when it can.
 */
export function newGameRefusals(
  input: Readonly<NewGameInput>,
  today: string,
): NewGameRefusal[] {
  return evaluate(input, today).refusals;
}

/** R7 to R10: the game to save, or the first reason it cannot be saved. */
export function buildNewGame(
  input: Readonly<NewGameInput>,
  today: string,
): Result<NewGame, NewGameRefusal> {
  const { refusals, game } = evaluate(input, today);
  const [refusal] = refusals;
  if (refusal !== undefined) return { ok: false, reason: refusal };
  if (game === null) throw new Error('a game without refusals must be built');
  return { ok: true, value: game };
}
