import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, delay, http } from 'msw';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { server } from '../../../tests/support/msw-server';
import { HomePage } from './HomePage';

function renderHome(): void {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

// covers UI-HOME-01, UI-HOME-02 and the loading state of S26 (unit only, see the contract Coverage table)
describe('HomePage', () => {
  it('mostra o título SavePoint e app e banco ok quando a saúde responde', async () => {
    server.use(
      http.get('*/api/health', () =>
        HttpResponse.json({ app: 'ok', db: 'ok' }),
      ),
    );

    renderHome();

    expect(
      await screen.findByRole('heading', { name: 'SavePoint' }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/banco.*ok|ok.*banco/i)).toBeInTheDocument();
    expect(screen.queryByText(/não está respondendo/i)).not.toBeInTheDocument();
  });

  it('com o banco fora mostra o título e uma mensagem de erro dizendo que o banco não está respondendo', async () => {
    server.use(
      http.get('*/api/health', () =>
        HttpResponse.json({ app: 'ok', db: 'down' }, { status: 503 }),
      ),
    );

    renderHome();

    expect(
      await screen.findByRole('heading', { name: 'SavePoint' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/banco.*não está respondendo/i),
    ).toBeInTheDocument();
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

    renderHome();

    expect(
      await screen.findByText(/não foi possível consultar a saúde/i),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Tentar de novo' }),
    );
    expect(await screen.findByText(/banco.*ok|ok.*banco/i)).toBeInTheDocument();
    expect(calls).toBe(2);
    expect(
      screen.queryByText(/não foi possível consultar a saúde/i),
    ).not.toBeInTheDocument();
  });

  it('com corpo inválido mostra o erro genérico', async () => {
    server.use(
      http.get('*/api/health', () => HttpResponse.json({ app: 'talvez' })),
    );

    renderHome();

    expect(
      await screen.findByText(/não foi possível consultar a saúde/i),
    ).toBeInTheDocument();
  });

  it('com o banco fora, "Tentar de novo" consulta de novo e mostra o banco ok', async () => {
    let calls = 0;
    server.use(
      http.get('*/api/health', () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json({ app: 'ok', db: 'down' }, { status: 503 })
          : HttpResponse.json({ app: 'ok', db: 'ok' });
      }),
    );

    renderHome();

    await screen.findByText(/banco.*não está respondendo/i);
    await userEvent.click(
      screen.getByRole('button', { name: 'Tentar de novo' }),
    );
    expect(await screen.findByText(/banco.*ok|ok.*banco/i)).toBeInTheDocument();
    expect(calls).toBe(2);
  });

  it('durante a carga mostra um estado de carregando, sem o erro', async () => {
    server.use(
      http.get('*/api/health', async () => {
        await delay(300);
        return HttpResponse.json({ app: 'ok', db: 'ok' });
      }),
    );

    renderHome();

    expect(await screen.findByText(/carregando/i)).toBeInTheDocument();
    expect(screen.queryByText(/não está respondendo/i)).not.toBeInTheDocument();
    expect(await screen.findByText(/banco.*ok|ok.*banco/i)).toBeInTheDocument();
  });
});
