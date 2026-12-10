/**
 * Expected failure as a value (guideline G3): `{ ok: true, value }` or
 * `{ ok: false, reason }`, where `reason` is a union of literals.
 */
export type Result<T, R extends string> =
  { ok: true; value: T } | { ok: false; reason: R };
