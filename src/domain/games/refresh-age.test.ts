import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { daysSince } from './refresh-age';

/**
 * Convention (spec 4.1, S7): `daysSince(instant, today)` is the number of
 * calendar days, in the device's time zone, from the day of `instant` to
 * `today` (`YYYY-MM-DD`); `null` when the game was never refreshed. The screen
 * turns 0 into "Atualizado hoje", 1 into "Atualizado há 1 dia", n into
 * "Atualizado há n dias" and `null` into "Nunca atualizado".
 */

beforeEach(() => {
  vi.stubEnv('TZ', 'America/Sao_Paulo');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const TODAY = '2026-12-16';

// covers SVC-AGE-01 (S7)
describe('S7: "Atualizado há X dias"', () => {
  it('hoje 00:10 (já é o dia 16 no aparelho) são 0 dias', () => {
    expect(daysSince('2026-12-16T00:10:00-03:00', TODAY)).toBe(0);
  });

  it('ontem 23:50 no aparelho (já é dia 16 em UTC) é 1 dia', () => {
    expect(daysSince('2026-12-15T23:50:00-03:00', TODAY)).toBe(1);
  });

  it('04/12/2026 são 12 dias', () => {
    expect(daysSince('2026-12-04T15:00:00-03:00', TODAY)).toBe(12);
  });

  it('nunca atualizado é null', () => {
    expect(daysSince(null, TODAY)).toBeNull();
  });
});
