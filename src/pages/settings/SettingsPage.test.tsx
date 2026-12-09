import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, delay, http } from 'msw';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { server } from '../../../tests/support/msw-server';
import { SettingsPage } from './SettingsPage';

vi.hoisted(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-anon-key');
});

function renderSettings(): void {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/configuracoes']}>
        <SettingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const healthy = (): ReturnType<typeof http.get> =>
  http.get('*/api/health', () => HttpResponse.json({ app: 'ok', db: 'ok' }));

// covers UI-SETTINGS-01 (screen part) and the health states that moved from the F00 home page (S14)
describe('SettingsPage', () => {
  it('mostra o título Configurações, o botão Sair e o cartão Ambiente com app e banco ok', async () => {
    server.use(healthy());

    renderSettings();

    expect(
      await screen.findByRole('heading', { name: 'Configurações' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sair' })).toBeInTheDocument();
    expect(screen.getByText('Ambiente')).toBeInTheDocument();
    expect(await screen.findByText(/banco.*ok|ok.*banco/i)).toBeInTheDocument();
    expect(screen.getByText(/app.*ok/i)).toBeInTheDocument();
  });

  it('com o banco fora o cartão diz que o banco não está respondendo', async () => {
    server.use(
      http.get('*/api/health', () =>
        HttpResponse.json({ app: 'ok', db: 'down' }, { status: 503 }),
      ),
    );

    renderSettings();

    expect(
      await screen.findByText(/banco.*não está respondendo/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sair' })).toBeInTheDocument();
  });

  it('com falha que não é 503 mostra o erro genérico e "Tentar de novo" consulta de novo', async () => {
    let calls = 0;
    server.use(
      http.get('*/api/health', () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json({ error: 'internal' }, { status: 500 })
          : HttpResponse.json({ app: 'ok', db: 'ok' });
      }),
    );

    renderSettings();

    expect(
      await screen.findByText(/não foi possível consultar a saúde/i),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Tentar de novo' }),
    );
    expect(await screen.findByText(/banco.*ok|ok.*banco/i)).toBeInTheDocument();
    expect(calls).toBe(2);
  });

  it('com corpo inválido mostra o erro genérico', async () => {
    server.use(
      http.get('*/api/health', () => HttpResponse.json({ app: 'talvez' })),
    );

    renderSettings();

    expect(
      await screen.findByText(/não foi possível consultar a saúde/i),
    ).toBeInTheDocument();
  });

  it('durante a carga mostra um estado de carregando, sem o erro', async () => {
    server.use(
      http.get('*/api/health', async () => {
        await delay(300);
        return HttpResponse.json({ app: 'ok', db: 'ok' });
      }),
    );

    renderSettings();

    expect(await screen.findByText(/carregando/i)).toBeInTheDocument();
    expect(screen.queryByText(/não está respondendo/i)).not.toBeInTheDocument();
    expect(await screen.findByText(/banco.*ok|ok.*banco/i)).toBeInTheDocument();
  });
});
