import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, delay, http } from 'msw';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { seedSignedInSession } from '../../../tests/support/preferences-mock';
import { server } from '../../../tests/support/msw-server';
import { CompletedPage } from './CompletedPage';

vi.hoisted(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-anon-key');
});

const YEAR = new Date().getFullYear();
const COVER = 'https://images.igdb.com/igdb/image/upload/t_cover_big/x.jpg';

interface CompletionRow {
  month: string;
  rating?: number | null;
  comment?: string | null;
}

interface RowInput {
  title: string;
  platform?: string;
  coverUrl?: string | null;
  status?: string | null;
  completions?: CompletionRow[];
}

let rowCounter = 0;

/** A row of `games` as PostgREST returns it, with its embedded completions. */
function gameRow(input: RowInput): Record<string, unknown> {
  rowCounter += 1;
  const id = `00000000-0000-4000-8000-${String(rowCounter).padStart(12, '0')}`;
  return {
    id,
    title: input.title,
    platform: input.platform ?? 'switch',
    igdb_id: null,
    cover_url: input.coverUrl ?? null,
    release_precision: 'tbd',
    release_date: null,
    ownership: 'NAO_TENHO',
    subscription_service: null,
    subscription_service_name: null,
    subscription_ends_on: null,
    watch_year: null,
    purchase_planned: null,
    purchased_on: null,
    backlog_status: input.status ?? null,
    backlog_added_at: null,
    category_genre: 'adventure',
    account_category_id: null,
    locked_fields: [],
    started_on: null,
    abandoned_month: null,
    pre_completion_status: null,
    game_completions: (input.completions ?? []).map((completion, index) => ({
      id: `${id}-c${String(index)}`,
      completed_month: completion.month,
      rating: completion.rating ?? null,
      comment: completion.comment ?? null,
      created_at: `2026-01-01T00:00:0${String(index)}.000Z`,
    })),
    refreshed_at: null,
    failed_sources: [],
    release_origin: null,
    critic_score: null,
    critic_score_origin: null,
    metacritic_slug: null,
    playtime_main: null,
    playtime_main_extra: null,
    playtime_origin: null,
    hltb_id: null,
    release_history: [],
    created_at: '2026-01-01T00:00:00.000Z',
  };
}

function january(year: number): string {
  return `${String(year)}-01-01`;
}

/** HISTORICO of the contract, as the collection returns it. */
function historico(): Record<string, unknown>[] {
  return [
    gameRow({
      title: 'Astro Bot',
      platform: 'ps5',
      status: 'ZERADO',
      completions: [
        { month: january(YEAR), rating: 8, comment: 'Muito criativo' },
      ],
    }),
    gameRow({
      title: 'Hades II',
      platform: 'pc',
      status: 'ZERADO',
      completions: [{ month: january(YEAR), rating: 10 }],
    }),
    gameRow({
      title: 'Metroid Dread',
      platform: 'switch',
      status: 'ZERADO',
      completions: [{ month: january(YEAR) }],
    }),
    gameRow({
      title: 'Celeste',
      platform: 'switch',
      status: 'ZERADO',
      completions: [
        { month: `${String(YEAR - 1)}-09-01`, rating: 7 },
        { month: `${String(YEAR - 1)}-03-01`, rating: 6 },
      ],
    }),
    gameRow({ title: 'Jogo Largado', platform: 'pc', status: 'ABANDONADO' }),
  ];
}

function serve(rows: Record<string, unknown>[]): void {
  server.use(http.get('*/rest/v1/games', () => HttpResponse.json(rows)));
}

function renderPage(path = '/zerados'): void {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <CompletedPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function monthTitles(): string[] {
  return screen
    .queryAllByText(/^[A-Za-zçÇ]+\/\d{4}$/)
    .map((element) => element.textContent);
}

beforeEach(() => {
  window.localStorage.clear();
  seedSignedInSession();
});

// covers UI-EMPTY-01 (S7)
describe('CompletedPage: conta sem zerada', () => {
  it('S7: mostra a tela vazia com a orientação de como adicionar jogos, sem filtros nem total', async () => {
    serve([]);

    renderPage();

    expect(
      await screen.findByText('Nenhum jogo zerado ainda.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Quando você zerar um jogo, ele aparece aqui. Comece adicionando jogos com o +.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('S7: jogos sem nenhuma zerada (um abandonado) também mostram a tela vazia', async () => {
    serve([gameRow({ title: 'Jogo Largado', status: 'ABANDONADO' })]);

    renderPage();

    expect(
      await screen.findByText('Nenhum jogo zerado ainda.'),
    ).toBeInTheDocument();
  });
});

// covers UI-LIST-01 (S4, S5, R33, R34)
describe('CompletedPage: lista do ano atual', () => {
  it('S8: enquanto carrega mostra "Carregando…"', async () => {
    server.use(
      http.get('*/rest/v1/games', async () => {
        await delay(50);
        return HttpResponse.json([]);
      }),
    );

    renderPage();

    expect(screen.getByText('Carregando…')).toBeInTheDocument();
    expect(
      await screen.findByText('Nenhum jogo zerado ainda.'),
    ).toBeInTheDocument();
  });

  it('S1, S5: abre no ano atual com "3 zerados em <ano>", "média 9" e sem meta; abandonado e outro ano ficam fora', async () => {
    serve(historico());

    renderPage();

    expect(
      await screen.findByText(`3 zerados em ${String(YEAR)}`),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      `3 zerados em ${String(YEAR)}`,
    );
    expect(screen.getByText('média 9')).toBeInTheDocument();
    expect(screen.queryByText(/meta/i)).toBeNull();
    expect(monthTitles()).toEqual([`Janeiro/${String(YEAR)}`]);
    expect(screen.getByText('Astro Bot')).toBeInTheDocument();
    expect(screen.getByText('Hades II')).toBeInTheDocument();
    expect(screen.getByText('Metroid Dread')).toBeInTheDocument();
    expect(screen.queryByText('Celeste')).toBeNull();
    expect(screen.queryByText('Jogo Largado')).toBeNull();
  });

  it('S4: o cartão mostra plataforma, "Nota: 8/10" e o comentário; sem nota ou comentário a linha não aparece', async () => {
    serve(historico());

    renderPage();
    await screen.findByText('Astro Bot');

    expect(screen.getByText('Nota: 8/10')).toBeInTheDocument();
    expect(screen.getByText('Nota: 10/10')).toBeInTheDocument();
    expect(screen.getByText('Muito criativo')).toBeInTheDocument();
    expect(screen.getAllByText(/^Nota:/)).toHaveLength(2);
    // the chip of the filter and the badge of the card
    expect(screen.getAllByText('PS5').length).toBeGreaterThan(1);
    expect(screen.getAllByText('PC').length).toBeGreaterThan(1);
  });

  it('S5: "1 zerado" no singular e sem média quando nenhuma zerada tem nota', async () => {
    serve([
      gameRow({
        title: 'Metroid Dread',
        status: 'ZERADO',
        completions: [{ month: january(YEAR) }],
      }),
    ]);

    renderPage();

    expect(
      await screen.findByText(`1 zerado em ${String(YEAR)}`),
    ).toBeInTheDocument();
    expect(screen.queryByText(/média/)).toBeNull();
  });

  it('S1: valor desconhecido no endereço vale como o padrão', async () => {
    serve(historico());

    renderPage('/zerados?ano=abc&plataforma=nao-existe');

    expect(
      await screen.findByText(`3 zerados em ${String(YEAR)}`),
    ).toBeInTheDocument();
  });
});

// covers UI-FILTER-01, UI-FILTER-02 (S1, S2, S3, S5)
describe('CompletedPage: filtros', () => {
  it('S1, S3: "Todos os anos" mostra o histórico em meses do mais recente ao mais antigo; outro ano mostra só ele, com a média dele', async () => {
    serve(historico());
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Astro Bot');

    await user.selectOptions(screen.getByRole('combobox'), 'Todos os anos');

    expect(await screen.findByText('5 zerados')).toBeInTheDocument();
    expect(monthTitles()).toEqual([
      `Janeiro/${String(YEAR)}`,
      `Setembro/${String(YEAR - 1)}`,
      `Março/${String(YEAR - 1)}`,
    ]);

    await user.selectOptions(screen.getByRole('combobox'), String(YEAR - 1));

    expect(
      await screen.findByText(`2 zerados em ${String(YEAR - 1)}`),
    ).toBeInTheDocument();
    expect(screen.getByText('média 6,5')).toBeInTheDocument();
    expect(screen.getAllByText('Celeste')).toHaveLength(2);
    expect(screen.queryByText('Astro Bot')).toBeNull();
  });

  it('S2, S5: o filtro de plataforma oferece "Todas" e as plataformas com zerada; Switch restringe lista, total e média', async () => {
    serve(historico());
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Astro Bot');

    expect(
      screen.getAllByRole('radio').map((radio) => radio.textContent),
    ).toEqual(['Todas', 'Switch', 'PS5', 'PC']);

    await user.click(screen.getByRole('radio', { name: 'Switch' }));

    expect(
      await screen.findByText(`1 zerado em ${String(YEAR)}`),
    ).toBeInTheDocument();
    expect(screen.getByText('Metroid Dread')).toBeInTheDocument();
    expect(screen.queryByText('Astro Bot')).toBeNull();
    expect(screen.queryByText(/média/)).toBeNull();
  });

  it('S2: o endereço escolhe os filtros na abertura (volta do Detalhe)', async () => {
    serve(historico());

    renderPage(`/zerados?ano=${String(YEAR - 1)}&plataforma=switch`);

    expect(
      await screen.findByText(`2 zerados em ${String(YEAR - 1)}`),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Switch' })).toBeChecked();
    expect(screen.getByRole('combobox')).toHaveDisplayValue(String(YEAR - 1));
  });
});

// covers UI-EMPTY-02 (S7)
describe('CompletedPage: nada nos filtros', () => {
  it('S7: o total é 0 com a orientação; "Ver todos os anos" limpa os filtros e mostra a zerada', async () => {
    serve([
      gameRow({
        title: 'Celeste',
        status: 'ZERADO',
        completions: [{ month: `${String(YEAR - 1)}-09-01`, rating: 7 }],
      }),
    ]);
    const user = userEvent.setup();
    renderPage();

    expect(
      await screen.findByText(`0 zerados em ${String(YEAR)}`),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Nenhum jogo zerado com estes filtros.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Celeste')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Ver todos os anos' }));

    expect(await screen.findByText('Celeste')).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveDisplayValue('Todos os anos');
    expect(screen.getByRole('radio', { name: 'Todas' })).toBeChecked();
    expect(
      screen.queryByText('Nenhum jogo zerado com estes filtros.'),
    ).toBeNull();
  });
});

// covers UI-ERROR-01 (S8)
describe('CompletedPage: leitura falha', () => {
  it('S8: mostra o erro com "Tentar de novo"; com a leitura de volta, a lista aparece', async () => {
    let failing = true;
    server.use(
      http.get('*/rest/v1/games', () =>
        failing
          ? HttpResponse.json(
              { code: 'XX000', message: 'falha simulada' },
              { status: 500 },
            )
          : HttpResponse.json(historico()),
      ),
    );
    const user = userEvent.setup();
    renderPage();

    expect(
      await screen.findByText('Não foi possível carregar os jogos zerados.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Astro Bot')).toBeNull();

    failing = false;
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByText('Astro Bot')).toBeInTheDocument();
    expect(
      screen.queryByText('Não foi possível carregar os jogos zerados.'),
    ).toBeNull();
  });
});

// covers UI-COVER-01 (S11)
describe('CompletedPage: capa', () => {
  it('S4, S11: sem capa e com capa que falha mostram a inicial; a que carrega mostra "Capa de <título>"', async () => {
    serve([
      gameRow({
        title: 'Sem Capa',
        status: 'ZERADO',
        completions: [{ month: january(YEAR) }],
      }),
      gameRow({
        title: 'Falha',
        coverUrl: COVER,
        status: 'ZERADO',
        completions: [{ month: january(YEAR) }],
      }),
      gameRow({
        title: 'Carrega',
        coverUrl: `${COVER}?ok`,
        status: 'ZERADO',
        completions: [{ month: january(YEAR) }],
      }),
    ]);
    renderPage();
    await screen.findByText('Sem Capa');

    const broken = screen.getByRole('img', { name: 'Capa de Falha' });
    fireEvent.error(broken);

    expect(screen.queryByRole('img', { name: 'Capa de Falha' })).toBeNull();
    expect(screen.queryByRole('img', { name: 'Capa de Sem Capa' })).toBeNull();
    expect(screen.getByText('S')).toBeInTheDocument();
    expect(screen.getByText('F')).toBeInTheDocument();
    const shown = screen.getByRole('img', { name: 'Capa de Carrega' });
    expect(shown).toHaveAttribute('src', `${COVER}?ok`);
    expect(within(document.body).queryByText('C')).toBeNull();
  });
});
