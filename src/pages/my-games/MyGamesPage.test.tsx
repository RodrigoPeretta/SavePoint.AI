import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { MyGamesPage } from './MyGamesPage';

// covers UI-EMPTY-01 (Nenhum jogo na sua biblioteca., S10)
describe('MyGamesPage', () => {
  it('mostra a tela vazia com a orientação de como adicionar jogos', () => {
    render(
      <MemoryRouter>
        <MyGamesPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByText('Nenhum jogo na sua biblioteca.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Toque em + e escolha Meus jogos ou Assinatura para registrar um jogo que você tem.',
      ),
    ).toBeInTheDocument();
  });
});
