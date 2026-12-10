import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { WatchingPage } from './WatchingPage';

// covers UI-EMPTY-01 (Nenhum jogo de olho., S10)
describe('WatchingPage', () => {
  it('mostra a tela vazia com a orientação de como adicionar jogos', () => {
    render(
      <MemoryRouter>
        <WatchingPage />
      </MemoryRouter>,
    );

    expect(screen.getByText('Nenhum jogo de olho.')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Toque em + e escolha De olho para acompanhar um lançamento.',
      ),
    ).toBeInTheDocument();
  });
});
