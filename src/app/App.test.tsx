import { act, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../tests/support/msw-server';
import { App } from './App';
import { router } from './router';

vi.hoisted(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-anon-key');
  vi.stubEnv('VITE_LOCAL_PASSWORD_LOGIN', undefined);
});

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

// covers UI-ACCESS-01 (S7) and UI-NAV-05 (S5): without a session only the entry screen exists and no data is requested
describe('guarda de rotas sem sessão', () => {
  it.each([
    '/',
    '/configuracoes',
    '/meus-jogos',
    '/de-olho',
    '/zerados',
    '/adicionar',
    '/rota-que-nao-existe',
  ])(
    'a rota %s leva à tela de entrada, sem telas do app e sem requisição de dados',
    async (path) => {
      const dataRequests: string[] = [];
      server.use(
        http.all('*/rest/v1/*', ({ request }) => {
          dataRequests.push(request.url);
          return HttpResponse.json([]);
        }),
      );
      render(<App />);

      await act(async () => {
        await router.navigate(path);
      });

      expect(
        await screen.findByRole('button', { name: 'Entrar com Google' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('heading', { name: 'SavePoint' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/entrar');
      expect(screen.queryByText('Backlog')).not.toBeInTheDocument();
      expect(screen.queryByText('Configurações')).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Sair' }),
      ).not.toBeInTheDocument();
      expect(dataRequests).toEqual([]);
    },
  );
});

// covers UI-OFFLINE-02 (S16): the banner is above the router, so it shows on the entry screen too
describe('faixa de sem internet na tela de entrada', () => {
  it('sem conexão e sem sessão mostra o alerta e mantém "Entrar com Google"', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    render(<App />);

    await act(async () => {
      await router.navigate('/entrar');
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sem conexão. O SavePoint precisa de internet para funcionar.',
    );
    expect(
      screen.getByRole('button', { name: 'Entrar com Google' }),
    ).toBeInTheDocument();
  });
});
