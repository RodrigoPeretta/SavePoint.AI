import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { BackLink } from './BackLink';

function renderBack(state: unknown): HTMLElement {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/jogos/abc', state }]}>
      <BackLink />
    </MemoryRouter>,
  );
  return screen.getByRole('link', { name: 'Voltar' });
}

// covers UI-OPEN-01 (S6: volta com os filtros)
describe('BackLink', () => {
  it('S6: volta à aba de origem com os filtros guardados no estado', () => {
    const link = renderBack({
      from: '/zerados',
      search: '?ano=2024&plataforma=switch',
    });

    expect(link).toHaveAttribute('href', '/zerados?ano=2024&plataforma=switch');
  });

  it('S6: sem filtros guardados volta ao caminho simples da aba', () => {
    expect(renderBack({ from: '/zerados' })).toHaveAttribute(
      'href',
      '/zerados',
    );
  });

  it('S6: a origem desconhecida volta ao Backlog, sem acrescentar os filtros', () => {
    const link = renderBack({ from: '/outra-coisa', search: '?ano=2024' });

    expect(link).toHaveAttribute('href', '/');
  });

  it('S6: sem estado nenhum volta ao Backlog', () => {
    expect(renderBack(null)).toHaveAttribute('href', '/');
  });
});
