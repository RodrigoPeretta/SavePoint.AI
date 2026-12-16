import { describe, expect, it } from 'vitest';
import { formatMonthTitle } from './dates';

// covers SVC-LIST-03 (S3: título do mês)
describe('formatMonthTitle', () => {
  it('S3: mostra o mês por extenso em pt-BR, com barra e o ano', () => {
    expect(formatMonthTitle('2024-09-01')).toBe('Setembro/2024');
    expect(formatMonthTitle('2026-01-01')).toBe('Janeiro/2026');
  });

  it('S3: os doze meses', () => {
    const names = [
      'Janeiro',
      'Fevereiro',
      'Março',
      'Abril',
      'Maio',
      'Junho',
      'Julho',
      'Agosto',
      'Setembro',
      'Outubro',
      'Novembro',
      'Dezembro',
    ];
    names.forEach((name, index) => {
      const month = String(index + 1).padStart(2, '0');
      expect(formatMonthTitle(`2025-${month}-01`)).toBe(`${name}/2025`);
    });
  });
});
