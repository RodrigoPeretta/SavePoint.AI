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

// covers UI-EMPTY-01 (Backlog, S10); the title and the Configurações link now live in the tabs layout (S4)
describe('HomePage (Backlog)', () => {
  it('mostra a tela vazia com a orientação de como adicionar jogos', () => {
    renderHome();

    expect(screen.getByText('Nenhum jogo ainda.')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Toque em + e escolha Backlog para colocar um jogo na fila.',
      ),
    ).toBeInTheDocument();
  });

  it('não mostra mais o estado do ambiente (foi para Configurações)', () => {
    renderHome();

    expect(screen.queryByText('Ambiente')).not.toBeInTheDocument();
    expect(screen.queryByText(/banco.*ok|ok.*banco/i)).not.toBeInTheDocument();
  });
});
