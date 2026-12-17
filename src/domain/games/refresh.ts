import { isDelay, mayCountAsDelay } from './delay.js';
import type { GameState } from './game.js';
import type { LockableField } from './locks.js';
import {
  nextPlaytime,
  playtimeChanged,
  usesIgdbTime,
  type HltbTimes,
  type PlaytimeState,
  type SourceTimes,
} from './playtime.js';
import { sameRelease, type Release } from './release.js';
import { nextScore, type SourceScores } from './score.js';
import {
  releaseOfOrigin,
  sourceRelease,
  suggestedGenre,
  type ReleasesByOrigin,
  type SourceRelease,
} from './search-choice.js';
import { watchYearAfterRelease } from './watch-year.js';

/**
 * What an Atualizar writes (R25, R26, R28, R30, R35 to R37): the answer of the sources
 * applied to the game as it is stored right now. A locked field and an empty
 * value of the source change nothing.
 */

interface IgdbData {
  readonly coverUrl: string | null;
  readonly genres: readonly string[];
  readonly releases: Readonly<Record<string, SourceRelease>>;
  readonly releasesByOrigin: ReleasesByOrigin;
  readonly playtime:
    ({ readonly status: 'ok' } & SourceTimes) | { readonly status: 'failed' };
}

type MetacriticData = SourceScores & { readonly slug: string };
type HltbData = SourceTimes & { readonly id: number };

interface SourceFailed {
  readonly status: 'failed';
  readonly reason: 'source-down' | 'not-found';
}

/** A site: its data, no page for the game (not a failure), a failure, or not asked. */
type SiteSource<T> =
  | { readonly status: 'ok'; readonly data: T }
  | { readonly status: 'none' }
  | { readonly status: 'skipped' }
  | SourceFailed;

/** The shape of `sources` in the answer of `/api/game-data` (F06 4.3). */
export interface GameSources {
  readonly igdb:
    { readonly status: 'ok'; readonly data: IgdbData } | SourceFailed;
  readonly metacritic: SiteSource<MetacriticData>;
  readonly hltb: SiteSource<HltbData>;
}

/** A source that failed and why; `no-playtime`: only the time of IGDB was missing (S5). */
export type RefreshFailure =
  | {
      readonly source: 'igdb';
      readonly reason: SourceFailed['reason'] | 'no-playtime';
    }
  | {
      readonly source: 'metacritic' | 'hltb';
      readonly reason: SourceFailed['reason'];
    };

/** One thing that changed, as the Detalhe and the summary show it (S4, S18). */
export type GameChange =
  | {
      readonly kind: 'release';
      readonly from: Release;
      readonly to: Release;
      readonly delay: boolean;
    }
  | { readonly kind: 'watch-year'; readonly from: number; readonly to: number }
  | { readonly kind: 'cover' }
  | {
      readonly kind: 'category';
      /** Genre keys; `from` is `null` when it was a category of the account, or none. */
      readonly from: string | null;
      readonly fromAccountCategoryId: string | null;
      readonly to: string;
    }
  | {
      readonly kind: 'score';
      readonly from: number | null;
      /** The score was, or is now, the overall one of the page (R35). */
      readonly fromOverall: boolean;
      readonly to: number;
      readonly overall: boolean;
    }
  | {
      readonly kind: 'playtime';
      readonly main: number | null;
      readonly mainExtra: number | null;
      readonly origin: 'hltb' | 'igdb';
    }
  /** The stored page no longer exists and another one took its place (S4). */
  | { readonly kind: 'source-page'; readonly source: 'metacritic' | 'hltb' };

/** The fields to write; one left out stays as it is. */
interface RefreshPatch {
  release?: Release;
  releaseOrigin?: string;
  releaseCountsAsDelay?: boolean;
  watchYear?: number;
  coverUrl?: string;
  categoryGenre?: string;
  accountCategoryId?: null;
  criticScore?: number | null;
  criticScoreOrigin?: GameState['criticScoreOrigin'];
  metacriticSlug?: string;
  playtimeMain?: number | null;
  playtimeMainExtra?: number | null;
  playtimeOrigin?: GameState['playtimeOrigin'];
  hltbId?: number;
  refreshedAt?: string;
  failedSources: string[];
}

type RefreshPatchFields = Omit<RefreshPatch, 'failedSources'>;

type RefreshState = Pick<
  GameState,
  | 'platform'
  | 'release'
  | 'releaseOrigin'
  | 'coverUrl'
  | 'categoryGenre'
  | 'accountCategoryId'
  | 'lockedFields'
  | 'ownership'
  | 'watchYear'
  | 'failedSources'
  | 'criticScore'
  | 'criticScoreOrigin'
  | 'metacriticSlug'
  | 'playtimeMain'
  | 'playtimeMainExtra'
  | 'playtimeOrigin'
  | 'hltbId'
>;

/** The identification the request carried (S11). */
export interface RequestedPages {
  readonly metacriticSlug: string | null;
  readonly hltbId: number | null;
}

/** What one source changes. */
interface Part {
  readonly patch: Readonly<RefreshPatchFields>;
  readonly changes: readonly GameChange[];
}

const NOTHING: Part = { patch: {}, changes: [] };
const SKIPPED = { status: 'skipped' } as const;
const NO_PLAYTIME: PlaytimeState = {
  playtimeMain: null,
  playtimeMainExtra: null,
  playtimeOrigin: null,
};

function isOpen(
  game: Readonly<Pick<GameState, 'lockedFields'>>,
  field: LockableField,
): boolean {
  return !game.lockedFields.includes(field);
}

/** R25 to R28, R30: release, cover and category of IGDB. */
function igdbPart(
  game: Readonly<RefreshState>,
  data: IgdbData,
  today: string,
): Part {
  const patch: RefreshPatchFields = {};
  const changes: GameChange[] = [];

  const found = sourceRelease(data.releases, game.platform);
  if (isOpen(game, 'release') && found !== null) {
    const { release, origin } = found;
    const moved = !sameRelease(game.release, release);
    const mayCount = mayCountAsDelay(
      { release: game.release, origin: game.releaseOrigin },
      origin,
      releaseOfOrigin(data.releasesByOrigin, game.platform, game.releaseOrigin),
      today,
    );
    if (moved || origin !== game.releaseOrigin) {
      patch.release = release;
      patch.releaseOrigin = origin;
      patch.releaseCountsAsDelay = mayCount;
    }
    if (moved) {
      changes.push({
        kind: 'release',
        from: game.release,
        to: release,
        delay: mayCount && isDelay(game.release, release, today),
      });
      const watchYear = watchYearAfterRelease(game, release, today);
      if (
        watchYear !== null &&
        game.watchYear !== null &&
        watchYear !== game.watchYear
      ) {
        patch.watchYear = watchYear;
        changes.push({
          kind: 'watch-year',
          from: game.watchYear,
          to: watchYear,
        });
      }
    }
  }

  const { coverUrl } = data;
  if (
    isOpen(game, 'cover') &&
    coverUrl !== null &&
    coverUrl !== game.coverUrl
  ) {
    patch.coverUrl = coverUrl;
    changes.push({ kind: 'cover' });
  }

  const genre = suggestedGenre(data.genres);
  if (
    isOpen(game, 'category') &&
    genre !== null &&
    genre !== game.categoryGenre
  ) {
    patch.categoryGenre = genre;
    patch.accountCategoryId = null;
    changes.push({
      kind: 'category',
      from: game.categoryGenre,
      fromAccountCategoryId: game.accountCategoryId,
      to: genre,
    });
  }

  return { patch, changes };
}

/** S4, R37: the answer came from another page, because the stored one no longer exists. */
function replaced<T>(stored: T | null, answered: T): boolean {
  return stored !== null && stored !== answered;
}

/** R35, R37: the critic score and the page of Metacritic. */
function scorePart(
  game: Readonly<RefreshState>,
  source: SiteSource<MetacriticData>,
): Part {
  if (source.status !== 'ok') return NOTHING;
  const { slug } = source.data;
  const patch: RefreshPatchFields = {};
  const changes: GameChange[] = [];
  const newPage = replaced(game.metacriticSlug, slug);
  if (slug !== game.metacriticSlug) patch.metacriticSlug = slug;
  if (newPage) changes.push({ kind: 'source-page', source: 'metacritic' });
  if (!isOpen(game, 'score')) return { patch, changes };

  // What came from the page that is gone does not stay (R37).
  const before =
    newPage && game.criticScoreOrigin !== null
      ? { ...game, criticScore: null, criticScoreOrigin: null }
      : game;
  const next = nextScore(before, source.data);
  if (
    next.criticScore !== game.criticScore ||
    next.criticScoreOrigin !== game.criticScoreOrigin
  ) {
    patch.criticScore = next.criticScore;
    patch.criticScoreOrigin = next.criticScoreOrigin;
  }
  if (next.criticScore !== null && next.criticScore !== game.criticScore) {
    changes.push({
      kind: 'score',
      from: game.criticScore,
      fromOverall: game.criticScoreOrigin === 'overall',
      to: next.criticScore,
      overall: next.criticScoreOrigin === 'overall',
    });
  }
  return { patch, changes };
}

/**
 * R36, R37: the play time and the page of HowLongToBeat. `igdbMissed` tells
 * that the IGDB time would have been written, had it come (S5).
 */
function playtimePart(
  game: Readonly<RefreshState>,
  source: SiteSource<HltbData>,
  igdb: GameSources['igdb'],
): Part & { readonly igdbMissed: boolean } {
  const patch: RefreshPatchFields = {};
  const changes: GameChange[] = [];
  let before: PlaytimeState = game;
  let hltb: HltbTimes = source.status === 'none' ? 'none' : 'no-answer';
  if (source.status === 'ok') {
    const { id, main, mainExtra } = source.data;
    hltb = { main, mainExtra };
    if (id !== game.hltbId) patch.hltbId = id;
    if (replaced(game.hltbId, id)) {
      changes.push({ kind: 'source-page', source: 'hltb' });
      // What came from the page that is gone does not stay (R37).
      if (game.playtimeOrigin === 'hltb') before = NO_PLAYTIME;
    }
  }
  if (!isOpen(game, 'playtime')) return { patch, changes, igdbMissed: false };

  const answer = igdb.status === 'ok' ? igdb.data.playtime : null;
  const next = nextPlaytime(
    before,
    hltb,
    answer?.status === 'ok' ? answer : null,
  );
  if (
    next.playtimeMain !== game.playtimeMain ||
    next.playtimeMainExtra !== game.playtimeMainExtra ||
    next.playtimeOrigin !== game.playtimeOrigin
  ) {
    Object.assign(patch, next);
  }
  const { playtimeMain: main, playtimeMainExtra: mainExtra } = next;
  if (
    (main !== null || mainExtra !== null) &&
    next.playtimeOrigin !== null &&
    playtimeChanged(game, next)
  ) {
    changes.push({
      kind: 'playtime',
      main,
      mainExtra,
      origin: next.playtimeOrigin,
    });
  }
  return {
    patch,
    changes,
    igdbMissed: answer?.status === 'failed' && usesIgdbTime(before, hltb),
  };
}

/** S5 to S7: the sources that failed, in the order of the screen. */
function failuresOf(
  { igdb, metacritic, hltb }: GameSources,
  igdbMissed: boolean,
): RefreshFailure[] {
  const failures: RefreshFailure[] = [];
  if (igdb.status === 'failed') {
    failures.push({ source: 'igdb', reason: igdb.reason });
  } else if (igdbMissed) {
    failures.push({ source: 'igdb', reason: 'no-playtime' });
  }
  if (metacritic.status === 'failed') {
    failures.push({ source: 'metacritic', reason: metacritic.reason });
  }
  if (hltb.status === 'failed') {
    failures.push({ source: 'hltb', reason: hltb.reason });
  }
  return failures;
}

/**
 * The answer of every source applied to the game (S5, S6): one that failed
 * does not stop the others. A site answer is left out when the game's page is
 * no longer the one the request carried (S11).
 */
export function applyRefresh(
  game: Readonly<RefreshState>,
  answered: GameSources,
  today: string,
  requested: RequestedPages,
): {
  readonly patch: RefreshPatch;
  readonly changes: GameChange[];
  readonly failures: RefreshFailure[];
} {
  const samePage = game.hltbId === requested.hltbId;
  const sources: GameSources = {
    igdb: answered.igdb,
    metacritic:
      game.metacriticSlug === requested.metacriticSlug
        ? answered.metacritic
        : SKIPPED,
    hltb: samePage ? answered.hltb : SKIPPED,
  };
  const { igdb, metacritic, hltb } = sources;

  const fromIgdb =
    igdb.status === 'ok' ? igdbPart(game, igdb.data, today) : NOTHING;
  const score = scorePart(game, metacritic);
  const playtime = samePage
    ? playtimePart(game, hltb, igdb)
    : { ...NOTHING, igdbMissed: false };

  const failures = failuresOf(sources, playtime.igdbMissed);
  const marked = new Set<string>(failures.map(({ source }) => source));
  for (const [source, { status }] of Object.entries(sources)) {
    if (status === 'skipped' && game.failedSources.includes(source)) {
      marked.add(source);
    }
  }
  const responded = Object.values(sources).some(
    ({ status }) => status === 'ok' || status === 'none',
  );
  return {
    patch: {
      ...fromIgdb.patch,
      ...score.patch,
      ...playtime.patch,
      failedSources: Object.keys(sources).filter((source) =>
        marked.has(source),
      ),
      ...(responded ? { refreshedAt: new Date().toISOString() } : {}),
    },
    changes: [...fromIgdb.changes, ...score.changes, ...playtime.changes],
    failures,
  };
}
