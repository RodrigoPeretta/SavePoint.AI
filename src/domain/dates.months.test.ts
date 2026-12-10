import { describe, expect, it } from 'vitest';
import { formatMonth, monthStart } from './dates';

// covers SVC-DONE-01, SVC-ABAN-01 (spec 4.1: helpers of `dates.ts`)
describe('meses guardados como o dia 1 (architecture/TD-08)', () => {
  it('monthStart leva qualquer data ao dia 1 do mês', () => {
    expect(monthStart('2026-03-15')).toBe('2026-03-01');
    expect(monthStart('2026-12-31')).toBe('2026-12-01');
    expect(monthStart('2026-03-01')).toBe('2026-03-01');
  });

  it('formatMonth mostra o mês abreviado em pt-BR e o ano', () => {
    expect(formatMonth('2026-03-01')).toBe('mar/2026');
    expect(formatMonth('2025-06-01')).toBe('jun/2025');
    expect(formatMonth('2026-12-01')).toBe('dez/2026');
  });
});
