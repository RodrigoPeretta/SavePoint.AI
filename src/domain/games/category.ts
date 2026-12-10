import { normalizeTitle } from './duplicate';
import { GENRE_CATALOG, genreKeysFromIgdb, type GenreKey } from './genres';

/** R11: the first known genre of the game, in IGDB order, or `null`. */
export function suggestCategory(
  igdbGenreIds: readonly number[],
): GenreKey | null {
  return genreKeysFromIgdb(igdbGenreIds)[0] ?? null;
}

export const CATEGORY_NAME_MAX = 40;

/** The key two category names are compared by (R12): same as a normalized title. */
export function categoryNameKey(name: string): string {
  return normalizeTitle(name);
}

export interface AccountCategoryRef {
  readonly id: string;
  readonly name: string;
}

export type ExistingCategory =
  | { readonly kind: 'genre'; readonly key: GenreKey }
  | { readonly kind: 'account'; readonly id: string };

export type CategoryNameCheck =
  | { readonly ok: true; readonly value: string }
  | {
      readonly ok: false;
      readonly reason: 'category-name-empty' | 'category-name-too-long';
    }
  | {
      readonly ok: false;
      readonly reason: 'category-exists';
      readonly existing: ExistingCategory;
    };

/**
 * R12: a new category name has 1 to 40 characters after trimming and is not
 * already in the list (a translated genre or a category of the account),
 * comparing without case, accents or repeated spaces. Refused as existing, it
 * points to the existing one so the form can select it.
 */
export function checkNewCategoryName(
  name: string,
  existing: readonly AccountCategoryRef[],
): CategoryNameCheck {
  const trimmed = name.trim();
  if (trimmed.length === 0) return { ok: false, reason: 'category-name-empty' };
  if (trimmed.length > CATEGORY_NAME_MAX) {
    return { ok: false, reason: 'category-name-too-long' };
  }
  const key = categoryNameKey(trimmed);
  const genre = GENRE_CATALOG.find(
    (item) => categoryNameKey(item.name) === key,
  );
  if (genre !== undefined) {
    return {
      ok: false,
      reason: 'category-exists',
      existing: { kind: 'genre', key: genre.key },
    };
  }
  const account = existing.find((item) => categoryNameKey(item.name) === key);
  if (account !== undefined) {
    return {
      ok: false,
      reason: 'category-exists',
      existing: { kind: 'account', id: account.id },
    };
  }
  return { ok: true, value: trimmed };
}
