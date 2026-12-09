import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { HomePage } from './HomePage';

function renderHome(): void {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

// covers UI-LOGIN-04 (screen part, S11): the F00 health states moved to SettingsPage.test.tsx
describe('HomePage (tela provisória Backlog)', () => {
  it('mostra o título Backlog, o estado vazio e o link Configurações', () => {
    renderHome();

    expect(
      screen.getByRole('heading', { name: 'Backlog' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Nenhum jogo ainda.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Configurações' })).toHaveAttribute(
      'href',
      '/configuracoes',
    );
  });

  it('não mostra mais o estado do ambiente (foi para Configurações)', () => {
    renderHome();

    expect(screen.queryByText('Ambiente')).not.toBeInTheDocument();
    expect(screen.queryByText(/banco.*ok|ok.*banco/i)).not.toBeInTheDocument();
  });
});
