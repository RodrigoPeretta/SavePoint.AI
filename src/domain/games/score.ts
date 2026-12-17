import type { GameState } from './game.js';
import { onPlatform } from './search-choice.js';

/** The scores of a Metacritic page. */
export interface SourceScores {
  readonly overall: number | null;
  /** Per catalog platform key; a missing key means no score on it. */
  readonly platforms: Readonly<Record<string, number>>;
}

type ScoreState = Pick<GameState, 'criticScore' | 'criticScoreOrigin'>;

/**
 * R35, R26: the score the game has after reading its page: the one of its
 * platform (Steam Deck reads PC), else the overall one, which does not replace
 * a platform score of the same page; with neither, the stored one stays.
 */
export function nextScore(
  game: Readonly<ScoreState & Pick<GameState, 'platform'>>,
  source: SourceScores,
): ScoreState {
  const own = onPlatform(source.platforms, game.platform);
  if (own !== undefined) {
    return { criticScore: own, criticScoreOrigin: 'platform' };
  }
  if (source.overall !== null && game.criticScoreOrigin !== 'platform') {
    return { criticScore: source.overall, criticScoreOrigin: 'overall' };
  }
  return {
    criticScore: game.criticScore,
    criticScoreOrigin: game.criticScoreOrigin,
  };
}
