import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../../tests/support/msw-server';
import { LoginPage } from './LoginPage';

// The variable is on in this file (S10). The sibling file LoginPage.test.tsx
// covers the variable absent.
vi.hoisted(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-anon-key');
  vi.stubEnv('VITE_LOCAL_PASSWORD_LOGIN', 'true');
});

function renderLogin(): void {
  window.history.replaceState({}, '', '/entrar');
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/entrar']}>
        <LoginPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
});

// covers UI-LOGIN-05 (screen part) and the on side of UI-LOGIN-06 (S10)
describe('LoginPage com VITE_LOCAL_PASSWORD_LOGIN=true', () => {
  it('mostra o formulário E-mail / Senha / "Entrar com senha" além do botão do Google', () => {
    renderLogin();

    expect(screen.getByLabelText('E-mail')).toBeInTheDocument();
    expect(screen.getByLabelText('Senha')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Entrar com senha' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Entrar com Google' }),
    ).toBeInTheDocument();
  });

  it('com senha errada mostra "E-mail ou senha incorretos." e continua na entrada', async () => {
    server.use(
      http.post('*/auth/v1/token', () =>
        HttpResponse.json(
          {
            code: 400,
            error_code: 'invalid_credentials',
            msg: 'Invalid login credentials',
          },
          { status: 400 },
        ),
      ),
    );
    renderLogin();

    await userEvent.type(
      screen.getByLabelText('E-mail'),
      'dev@savepoint.local',
    );
    await userEvent.type(screen.getByLabelText('Senha'), 'senha-errada');
    await userEvent.click(
      screen.getByRole('button', { name: 'Entrar com senha' }),
    );

    expect(
      await screen.findByText('E-mail ou senha incorretos.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'SavePoint' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Backlog')).not.toBeInTheDocument();
  });
});
