import { describe, expect, it } from 'vitest';
import { formatHours } from './playtime';

// covers UI-REFRESH-01, UI-REFRESH-02 (S8, S12): the text of the hours
describe('formatHours: horas com vírgula e uma casa só quando precisa', () => {
  it.each([
    [48.7, '48,7 h'],
    [23.6, '23,6 h'],
    [30.5, '30,5 h'],
    [20, '20 h'],
    [0.1, '0,1 h'],
    [100, '100 h'],
  ])('%s vira "%s"', (hours, text) => {
    expect(formatHours(hours)).toBe(text);
  });
});
