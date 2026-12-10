import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from './LoginPage';

// The variable is absent in this file (UI-LOGIN-06). The sibling file
// LoginPage.local-password.test.tsx covers the variable on.
vi.hoisted(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-anon-key');
  vi.stubEnv('VITE_LOCAL_PASSWORD_LOGIN', undefined);
});

function renderLogin(search = ''): void {
  // Both the router and the window carry the URL, so the page can read either.
  window.history.replaceState({}, '', `/entrar${search}`);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/entrar${search}`]}>
        <LoginPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  window.history.replaceState({}, '', '/');
});

// covers UI-LOGIN-01 (screen part), UI-LOGIN-02, UI-LOGIN-03, UI-LOGIN-06 (S8, S9, S10)
describe('LoginPage', () => {
  it('mostra o título SavePoint e o botão "Entrar com Google", sem mensagem de erro', () => {
    renderLogin();

    expect(
      screen.getByRole('heading', { name: 'SavePoint' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Entrar com Google' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Acesso não autorizado')).not.toBeInTheDocument();
    expect(
      screen.queryByText(/não foi possível entrar/i),
    ).not.toBeInTheDocument();
  });

  it('R1: a volta barrada pelo hook (not_authorized) mostra "Acesso não autorizado" e mantém o botão', () => {
    renderLogin(
      '?error=server_error&error_code=unexpected_failure&error_description=' +
        encodeURIComponent('Database error saving new user: not_authorized'),
    );

    expect(screen.getByText('Acesso não autorizado')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Entrar com Google' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/não foi possível entrar/i),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Backlog')).not.toBeInTheDocument();
  });

  it('outro erro na volta mostra a mensagem genérica e não "Acesso não autorizado"', () => {
    renderLogin('?error=server_error');

    expect(
      screen.getByText('Não foi possível entrar. Tente de novo.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Acesso não autorizado')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Entrar com Google' }),
    ).toBeInTheDocument();
  });

  it('um erro com descrição que não leva o marcador é genérico', () => {
    renderLogin(
      '?error=access_denied&error_description=' +
        encodeURIComponent('User denied access'),
    );

    expect(
      screen.getByText('Não foi possível entrar. Tente de novo.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Acesso não autorizado')).not.toBeInTheDocument();
  });

  it('sem a variável local, o formulário de senha não existe', () => {
    renderLogin();

    expect(
      screen.getByRole('button', { name: 'Entrar com Google' }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('E-mail')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Senha')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Entrar com senha' }),
    ).not.toBeInTheDocument();
  });
});
