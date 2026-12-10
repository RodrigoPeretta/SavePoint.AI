/**
 * Expected failure as a value (guideline G3): `{ ok: true, value }` or
 * `{ ok: false, reason }`, where `reason` is a union of literals (or a list of
 * them, for a form that reports every refusal at once, F04 S5).
 */
export type Result<T, R extends string | readonly string[]> =
  { ok: true; value: T } | { ok: false; reason: R };
