import { describe, expect, it } from 'vitest';
import { formatRelease, releaseYear, validateRelease } from './release';

// covers SVC-REL-01 (spec 4.3)
describe('lançamento: precisão + início do período', () => {
  it('formata cada precisão como na spec 4.3', () => {
    expect(formatRelease({ precision: 'day', date: '2026-03-15' })).toBe(
      '15/03/2026',
    );
    expect(formatRelease({ precision: 'month', date: '2026-03-01' })).toBe(
      'mar/2026',
    );
    expect(formatRelease({ precision: 'quarter', date: '2026-07-01' })).toBe(
      'T3 2026',
    );
    expect(formatRelease({ precision: 'year', date: '2026-01-01' })).toBe(
      '2026',
    );
    expect(formatRelease({ precision: 'tbd', date: null })).toBe('TBD');
  });

  it('aceita os cinco lançamentos alinhados ao início do período', () => {
    for (const release of [
      { precision: 'day', date: '2026-03-15' },
      { precision: 'month', date: '2026-03-01' },
      { precision: 'quarter', date: '2026-07-01' },
      { precision: 'year', date: '2026-01-01' },
      { precision: 'tbd', date: null },
    ] as const) {
      expect(validateRelease(release).ok, release.precision).toBe(true);
    }
  });

  it('recusa os quatro lançamentos desalinhados com release-invalid', () => {
    for (const release of [
      { precision: 'month', date: '2026-03-15' },
      { precision: 'quarter', date: '2026-08-01' },
      { precision: 'year', date: '2026-02-01' },
      { precision: 'tbd', date: '2026-01-01' },
    ] as const) {
      expect(validateRelease(release), release.precision).toEqual({
        ok: false,
        reason: 'release-invalid',
      });
    }
  });

  it('releaseYear devolve o ano do período, ou nulo quando TBD', () => {
    expect(releaseYear({ precision: 'day', date: '2027-03-15' })).toBe(2027);
    expect(releaseYear({ precision: 'quarter', date: '2028-07-01' })).toBe(
      2028,
    );
    expect(releaseYear({ precision: 'tbd', date: null })).toBeNull();
  });
});
