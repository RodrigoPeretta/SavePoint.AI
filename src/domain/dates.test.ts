import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localToday, localYear } from './dates';

beforeEach(() => {
  vi.stubEnv('TZ', 'America/Sao_Paulo');
  vi.useFakeTimers({ toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

// covers SVC-RULES-02, SVC-RULES-03 (G8: "hoje" pelo fuso do aparelho)
describe('datas locais (G8)', () => {
  it('às 23:30 de 31/12 em São Paulo ainda é 2026, embora seja 2027 em UTC', () => {
    vi.setSystemTime(new Date('2026-12-31T23:30:00-03:00'));

    expect(localYear()).toBe(2026);
    expect(localToday()).toBe('2026-12-31');
  });

  it('às 23:30 de 10/12 em São Paulo ainda é dia 10, embora seja dia 11 em UTC', () => {
    vi.setSystemTime(new Date('2026-12-10T23:30:00-03:00'));

    expect(localToday()).toBe('2026-12-10');
  });
});
