import type { Result } from '../result.js';
import type { GameState } from './game.js';
import { LOCKABLE_FIELDS, type LockableField } from './locks.js';
import type { Release } from './release.js';
import {
  releaseOnPlatform,
  suggestedGenre,
  type SourceRelease,
} from './search-choice.js';

/**
 * "Ligar ao IGDB" (R18): links a game registered without IGDB to a search
 * result. The title stays. Release (other than TBD), cover and category already
 * filled stay and get a lock; TBD release, empty cover and empty category get
 * the IGDB data (release on the game's platform, cover, R11 suggestion) without
 * a lock. Critic score, play time and their locks stay as they are.
 */

/** What the link reads from a search result (the shape of `GameSearchResult`). */
export interface IgdbChoice {
  readonly igdbId: number;
  readonly coverUrl: string | null;
  readonly genres: readonly string[];
  readonly releases: Readonly<Record<string, SourceRelease>>;
}

export interface IgdbLinkPatch {
  readonly igdbId: number;
  readonly coverUrl: string | null;
  readonly release: Release;
  readonly releaseOrigin: string | null;
  readonly releaseCountsAsDelay: boolean;
  readonly categoryGenre: string | null;
  readonly accountCategoryId: string | null;
  readonly lockedFields: LockableField[];
}

type LinkState = Pick<
  GameState,
  | 'igdbId'
  | 'coverUrl'
  | 'release'
  | 'releaseOrigin'
  | 'categoryGenre'
  | 'accountCategoryId'
  | 'lockedFields'
>;

/** R18: the fields to write, or `already-linked` for a game that has an IGDB id. */
export function linkToIgdb(
  game: Readonly<LinkState>,
  result: Readonly<IgdbChoice>,
  platform: string,
): Result<IgdbLinkPatch, 'already-linked'> {
  if (game.igdbId !== null) return { ok: false, reason: 'already-linked' };
  const hasRelease = game.release.precision !== 'tbd';
  const hasCover = game.coverUrl !== null;
  const hasCategory =
    game.categoryGenre !== null || game.accountCategoryId !== null;
  const filled: Record<LockableField, boolean> = {
    release: hasRelease,
    cover: hasCover,
    category: hasCategory,
    score: false,
    playtime: false,
  };
  const { release, origin } = hasRelease
    ? { release: game.release, origin: game.releaseOrigin }
    : releaseOnPlatform(result.releases, platform);
  return {
    ok: true,
    value: {
      igdbId: result.igdbId,
      coverUrl: hasCover ? game.coverUrl : result.coverUrl,
      release,
      releaseOrigin: origin,
      // Only a TBD date changes here, and leaving TBD is never a delay (R14).
      releaseCountsAsDelay: true,
      categoryGenre: hasCategory
        ? game.categoryGenre
        : suggestedGenre(result.genres),
      accountCategoryId: game.accountCategoryId,
      // Canonical order, no repeats, as after a manual save (R17).
      lockedFields: LOCKABLE_FIELDS.filter(
        (field) => filled[field] || game.lockedFields.includes(field),
      ),
    },
  };
}
