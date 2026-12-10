import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { BottomNav } from './BottomNav';

function renderNav(path: string): void {
  render(
    <MemoryRouter initialEntries={[path]}>
      <BottomNav />
    </MemoryRouter>,
  );
}

// covers UI-NAV-01, UI-NAV-02 (S1, S2)
describe('BottomNav', () => {
  it('S1: a navegação "Navegação principal" tem exatamente Backlog, Meus jogos, De olho e Zerados, nessa ordem', () => {
    renderNav('/');

    const nav = screen.getByRole('navigation', { name: 'Navegação principal' });
    const links = Array.from(nav.querySelectorAll('a'));
    expect(links.map((link) => link.textContent.trim())).toEqual([
      'Backlog',
      'Meus jogos',
      'De olho',
      'Zerados',
    ]);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/',
      '/meus-jogos',
      '/de-olho',
      '/zerados',
    ]);
  });

  it('S1: não existe link do Painel', () => {
    renderNav('/');

    expect(
      screen.queryByRole('link', { name: 'Painel' }),
    ).not.toBeInTheDocument();
  });

  it.each([
    ['/', 'Backlog'],
    ['/meus-jogos', 'Meus jogos'],
    ['/de-olho', 'De olho'],
    ['/zerados', 'Zerados'],
  ])('S1: em %s só o link %s tem aria-current="page"', (path, current) => {
    renderNav(path);

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(4);
    for (const link of links) {
      if (link.textContent.trim() === current) {
        expect(link).toHaveAttribute('aria-current', 'page');
      } else {
        expect(link).not.toHaveAttribute('aria-current');
      }
    }
  });
});
