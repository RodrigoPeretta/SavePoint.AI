/**
 * Duplicate check before saving a game (R16).
 */

/** Ignores case, accents and repeated or edge spaces; punctuation counts. */
export function normalizeTitle(title: string): string {
  return title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('pt-BR')
    .trim()
    .replace(/\s+/g, ' ');
}

export interface DuplicateCandidate {
  readonly igdbId: number | null;
  readonly title: string;
  readonly platform: string;
}

export interface SavedGameRef {
  readonly id: string;
  readonly title: string;
  readonly platform: string;
  readonly igdbId: number | null;
}

/**
 * R16: the first game of `games` (pass them newest first) that duplicates the
 * candidate on the same platform.
 * - Candidate with an IGDB id: a game with the same id, or a game saved without
 *   IGDB with the same normalized title. Games with another id are not compared
 *   by title.
 * - Candidate without an IGDB id: any game with the same normalized title.
 */
export function findDuplicate<T extends SavedGameRef>(
  candidate: Readonly<DuplicateCandidate>,
  games: readonly T[],
): T | null {
  const title = normalizeTitle(candidate.title);
  return (
    games.find((game) => {
      if (game.platform !== candidate.platform) return false;
      if (candidate.igdbId !== null && game.igdbId !== null) {
        return game.igdbId === candidate.igdbId;
      }
      return normalizeTitle(game.title) === title;
    }) ?? null
  );
}
