import { isDelay, mayCountAsDelay } from './delay.js';
import type { GameState } from './game.js';
import type { LockableField } from './locks.js';
import { sameRelease, type Release } from './release.js';
import {
  releaseOfOrigin,
  sourceRelease,
  suggestedGenre,
  type ReleasesByOrigin,
  type SourceRelease,
} from './search-choice.js';
import { watchYearAfterRelease } from './watch-year.js';

/**
 * What an Atualizar writes (R25, R26, R28, R30, S5): the answer of the sources
 * applied to the game as it is stored right now. A locked field and an empty
 * value of the source change nothing.
 */

/** The shape of `sources` in the answer of `/api/game-data` (S2). */
export interface GameSources {
  readonly igdb:
    | {
        readonly status: 'ok';
        readonly data: {
          readonly coverUrl: string | null;
          readonly genres: readonly string[];
          readonly releases: Readonly<Record<string, SourceRelease>>;
          readonly releasesByOrigin: ReleasesByOrigin;
        };
      }
    | {
        readonly status: 'failed';
        readonly reason: 'source-down' | 'not-found';
      };
}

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
    };

/** The fields to write; one left out stays as it is. */
export interface RefreshPatch {
  release?: Release;
  releaseOrigin?: string;
  releaseCountsAsDelay?: boolean;
  watchYear?: number;
  coverUrl?: string;
  categoryGenre?: string;
  accountCategoryId?: null;
  refreshedAt?: string;
  failedSources: string[];
}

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
>;

export function applyRefresh(
  game: Readonly<RefreshState>,
  sources: GameSources,
  today: string,
): { readonly patch: RefreshPatch; readonly changes: GameChange[] } {
  const { igdb } = sources;
  if (igdb.status === 'failed') {
    return { patch: { failedSources: ['igdb'] }, changes: [] };
  }
  const patch: RefreshPatch = {
    failedSources: [],
    refreshedAt: new Date().toISOString(),
  };
  const changes: GameChange[] = [];
  const open = (field: LockableField): boolean =>
    !game.lockedFields.includes(field);

  const found = sourceRelease(igdb.data.releases, game.platform);
  if (open('release') && found !== null) {
    const { release, origin } = found;
    const moved = !sameRelease(game.release, release);
    const mayCount = mayCountAsDelay(
      { release: game.release, origin: game.releaseOrigin },
      origin,
      releaseOfOrigin(
        igdb.data.releasesByOrigin,
        game.platform,
        game.releaseOrigin,
      ),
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

  const { coverUrl } = igdb.data;
  if (open('cover') && coverUrl !== null && coverUrl !== game.coverUrl) {
    patch.coverUrl = coverUrl;
    changes.push({ kind: 'cover' });
  }

  const genre = suggestedGenre(igdb.data.genres);
  if (open('category') && genre !== null && genre !== game.categoryGenre) {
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
