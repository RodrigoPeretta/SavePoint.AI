import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useOnline } from './use-online';

afterEach(() => {
  vi.restoreAllMocks();
});

// covers UI-OFFLINE-01 (S16)
describe('useOnline', () => {
  it('reflete navigator.onLine na primeira leitura', () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);

    const { result } = renderHook(() => useOnline());

    expect(result.current).toBe(false);
  });

  it('muda para falso no evento offline e volta a verdadeiro no evento online', () => {
    const online = vi.spyOn(window.navigator, 'onLine', 'get');
    online.mockReturnValue(true);
    const { result } = renderHook(() => useOnline());
    expect(result.current).toBe(true);

    act(() => {
      online.mockReturnValue(false);
      window.dispatchEvent(new Event('offline'));
    });
    expect(result.current).toBe(false);

    act(() => {
      online.mockReturnValue(true);
      window.dispatchEvent(new Event('online'));
    });
    expect(result.current).toBe(true);
  });
});
