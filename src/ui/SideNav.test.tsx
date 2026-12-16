import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  MemoryRouter,
  Outlet,
  Route,
  Routes,
  useLocation,
  type InitialEntry,
} from 'react-router';
import { describe, expect, it } from 'vitest';
import { SideNav } from './SideNav';

const ACCOUNT = { name: 'Rodrigo Teste', photoUrl: null };

function Where(): React.JSX.Element {
  const location = useLocation();
  return (
    <output data-testid="where">
      {location.pathname}|{JSON.stringify(location.state)}
    </output>
  );
}

function Layout(): React.JSX.Element {
  return (
    <>
      <SideNav account={ACCOUNT} />
      <Where />
      <Outlet />
    </>
  );
}

function renderAt(entry: InitialEntry): void {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="*" element={null} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

function nav(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Navegação lateral' });
}

// covers UI-SIDE-01 (S2)
describe('SideNav: itens', () => {
  it('UI-SIDE-01: os itens, nesta ordem, sem Painel, e o nome acessível é só o texto', () => {
    renderAt('/');

    const links = within(nav()).getAllByRole('link');
    expect(links.map((link) => link.textContent.trim())).toEqual([
      'Adicionar jogo',
      'Backlog',
      'Meus jogos',
      'De olho',
      'Zerados',
      'Configurações',
    ]);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/adicionar',
      '/',
      '/meus-jogos',
      '/de-olho',
      '/zerados',
      '/configuracoes',
    ]);
    expect(
      screen.queryByRole('link', { name: 'Painel' }),
    ).not.toBeInTheDocument();
    for (const name of ['Backlog', 'Meus jogos', 'Configurações']) {
      expect(within(nav()).getByRole('link', { name })).toBeInTheDocument();
    }
  });

  it('UI-SIDE-01: mostra o logotipo simplificado com "SavePoint" e o nome da conta com title', () => {
    renderAt('/');

    expect(within(nav()).getByText('SavePoint')).toBeInTheDocument();
    const name = within(nav()).getByText('Rodrigo Teste');
    expect(name).toHaveAttribute('title', 'Rodrigo Teste');
  });
});

// covers UI-SIDE-01, UI-SIDE-02 (S3)
describe('SideNav: item atual', () => {
  it.each([
    ['/', 'Backlog'],
    ['/meus-jogos', 'Meus jogos'],
    ['/de-olho', 'De olho'],
    ['/zerados', 'Zerados'],
    ['/adicionar', 'Adicionar jogo'],
    ['/configuracoes', 'Configurações'],
  ])('UI-SIDE-01: em %s só %s tem aria-current="page"', (path, current) => {
    renderAt(path);

    for (const link of within(nav()).getAllByRole('link')) {
      if (link.textContent.trim() === current) {
        expect(link).toHaveAttribute('aria-current', 'page');
      } else {
        expect(link).not.toHaveAttribute('aria-current');
      }
    }
  });

  it('UI-SIDE-02: no Detalhe, a aba de origem tem aria-current="true"', () => {
    renderAt({ pathname: '/jogos/abc', state: { from: '/zerados' } });

    expect(
      within(nav()).getByRole('link', { name: 'Zerados' }),
    ).toHaveAttribute('aria-current', 'true');
    expect(
      within(nav()).getByRole('link', { name: 'Backlog' }),
    ).not.toHaveAttribute('aria-current');
  });

  it('UI-SIDE-02: no Detalhe aberto sem origem, a aba é Backlog', () => {
    renderAt('/jogos/abc');

    expect(
      within(nav()).getByRole('link', { name: 'Backlog' }),
    ).toHaveAttribute('aria-current', 'true');
  });

  it('UI-SIDE-02: uma origem inválida cai em Backlog', () => {
    renderAt({ pathname: '/jogos/abc', state: { from: '/qualquer' } });

    expect(
      within(nav()).getByRole('link', { name: 'Backlog' }),
    ).toHaveAttribute('aria-current', 'true');
  });
});

// covers UI-SIDE-03 (S4)
describe('SideNav: origem guardada', () => {
  async function stateAfterClick(
    entry: InitialEntry,
    link: string,
  ): Promise<string> {
    renderAt(entry);
    await userEvent.click(within(nav()).getByRole('link', { name: link }));
    return screen.getByTestId('where').textContent;
  }

  it('UI-SIDE-03: Adicionar jogo aberto numa aba guarda essa aba', async () => {
    expect(await stateAfterClick('/de-olho', 'Adicionar jogo')).toBe(
      '/adicionar|{"from":"/de-olho"}',
    );
  });

  it('UI-SIDE-03: Configurações aberto numa aba guarda essa aba', async () => {
    expect(await stateAfterClick('/zerados', 'Configurações')).toBe(
      '/configuracoes|{"from":"/zerados"}',
    );
  });

  it('UI-SIDE-03: de Adicionar jogo para Configurações, guarda a origem de Adicionar jogo', async () => {
    expect(
      await stateAfterClick(
        { pathname: '/adicionar', state: { from: '/de-olho' } },
        'Configurações',
      ),
    ).toBe('/configuracoes|{"from":"/de-olho"}');
  });

  it('UI-SIDE-03: do Detalhe para Adicionar jogo, guarda a origem do Detalhe', async () => {
    expect(
      await stateAfterClick(
        { pathname: '/jogos/abc', state: { from: '/zerados' } },
        'Adicionar jogo',
      ),
    ).toBe('/adicionar|{"from":"/zerados"}');
  });

  it('UI-SIDE-03: uma tela secundária sem origem guarda Backlog', async () => {
    expect(await stateAfterClick('/configuracoes', 'Adicionar jogo')).toBe(
      '/adicionar|{"from":"/"}',
    );
  });
});
