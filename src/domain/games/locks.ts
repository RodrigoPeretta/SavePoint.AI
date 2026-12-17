import { sameRelease, type Release } from './release.js';

/**
 * Lock per field (R17, detalhe-jogo/TD-02): a field saved by hand with a value
 * different from the stored one is locked, so the external sources (F05) leave
 * it alone. Release, cover, category, critic score and play time have a lock;
 * the two times share one (F06).
 */
export type LockableField =
  'release' | 'cover' | 'category' | 'score' | 'playtime';

/** Canonical order of the lockable fields (the order the list is stored in). */
export const LOCKABLE_FIELDS: readonly LockableField[] = [
  'release',
  'cover',
  'category',
  'score',
  'playtime',
];

/** The values whose lock depends only on having changed, as the form holds them. */
export interface LockableValues {
  readonly release: Readonly<Release>;
  readonly coverUrl: string | null;
  readonly categoryGenre: string | null;
  readonly accountCategoryId: string | null;
}

function changed(
  field: LockableField,
  current: LockableValues,
  edited: LockableValues,
): boolean {
  switch (field) {
    case 'release':
      return !sameRelease(current.release, edited.release);
    case 'cover':
      return current.coverUrl !== edited.coverUrl;
    case 'category':
      return (
        current.categoryGenre !== edited.categoryGenre ||
        current.accountCategoryId !== edited.accountCategoryId
      );
    // Their locks have exceptions (R17, R38): `edit-game.ts` adds them to `locked`.
    case 'score':
    case 'playtime':
      return false;
  }
}

/**
 * R17: the locks after a manual save: the ones already there plus every
 * lockable field whose value changed, in canonical order, without repeats.
 */
export function lockedAfterEdit<
  A extends LockableValues,
  B extends LockableValues,
>(
  current: Readonly<A>,
  edited: Readonly<B>,
  locked: readonly LockableField[],
): LockableField[] {
  return LOCKABLE_FIELDS.filter(
    (field) => locked.includes(field) || changed(field, current, edited),
  );
}

/** R17: the locks without `field` (the value stays as it is). */
export function unlock(
  locked: readonly LockableField[],
  field: LockableField,
): LockableField[] {
  return locked.filter((item) => item !== field);
}
