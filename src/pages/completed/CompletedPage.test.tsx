import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { CompletedPage } from './CompletedPage';

// covers UI-EMPTY-01 (Nenhum jogo zerado ainda., S10)
describe('CompletedPage', () => {
  it('mostra a tela vazia com a orientação de como adicionar jogos', () => {
    render(
      <MemoryRouter>
        <CompletedPage />
      </MemoryRouter>,
    );

    expect(screen.getByText('Nenhum jogo zerado ainda.')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Quando você zerar um jogo, ele aparece aqui. Comece adicionando jogos com o +.',
      ),
    ).toBeInTheDocument();
  });
});
