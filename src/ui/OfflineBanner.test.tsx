import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OfflineBanner } from './OfflineBanner';

const MESSAGE = 'Sem conexão. O SavePoint precisa de internet para funcionar.';

afterEach(() => {
  vi.restoreAllMocks();
});

// covers UI-OFFLINE-01 (S16)
describe('OfflineBanner', () => {
  it('com conexão não mostra o alerta', () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(true);

    render(<OfflineBanner />);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('aberto sem conexão mostra o alerta com a mensagem', () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);

    render(<OfflineBanner />);

    expect(screen.getByRole('alert')).toHaveTextContent(MESSAGE);
  });

  it('aparece no evento offline e some no evento online', () => {
    const online = vi.spyOn(window.navigator, 'onLine', 'get');
    online.mockReturnValue(true);
    render(<OfflineBanner />);

    act(() => {
      online.mockReturnValue(false);
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByRole('alert')).toHaveTextContent(MESSAGE);

    act(() => {
      online.mockReturnValue(true);
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
