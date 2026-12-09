import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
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
