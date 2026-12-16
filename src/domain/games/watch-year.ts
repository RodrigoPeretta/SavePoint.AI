import type { GameState } from './game.js';
import { watchYearInRange } from './new-game.js';
import { releaseYear, type Release } from './release.js';

/**
 * R30: the list year of a De olho game after its release becomes
 * `nextRelease`: the new release year, or the year after the current list when
 * it turns TBD. The stored year stays when the release year does not change,
 * when the new one is out of the R7 range, and for any other ownership.
 */
export function watchYearAfterRelease(
  game: Readonly<Pick<GameState, 'ownership' | 'watchYear' | 'release'>>,
  nextRelease: Readonly<Release>,
  today: string,
): number | null {
  const { ownership, watchYear, release } = game;
  if (ownership !== 'DE_OLHO' || watchYear === null) return watchYear;
  const year = releaseYear(nextRelease);
  if (year === releaseYear(release)) return watchYear;
  const next = year ?? watchYear + 1;
  return watchYearInRange(next, today) ? next : watchYear;
}
