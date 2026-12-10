import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { AddGamePage } from './AddGamePage';

// covers UI-NAV-03 (screen part, S3)
describe('AddGamePage (tela provisória)', () => {
  it('mostra o título, o aviso "Chega na próxima versão." e o link Voltar', () => {
    render(
      <MemoryRouter initialEntries={['/adicionar']}>
        <AddGamePage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', { name: 'Adicionar jogo' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Chega na próxima versão.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar' })).toBeInTheDocument();
  });

  it('sem origem, Voltar leva ao Backlog', () => {
    render(
      <MemoryRouter initialEntries={['/adicionar']}>
        <AddGamePage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Voltar' })).toHaveAttribute(
      'href',
      '/',
    );
  });
});
