import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../tests/support/msw-server';
import { seedSignedInSession } from '../../tests/support/preferences-mock';
import { gameDataOk } from '../../tests/support/refresh-mocks';
import { useBackgroundRefresh } from './game-refresh';
import {
  cancelRefreshAll,
  dropRefreshAll,
  useRefreshAll,
  useStartRefreshAll,
} from './refresh-all';

vi.hoisted(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-anon-key');
});

const COVER =
  'https://images.igdb.com/igdb/image/upload/t_cover_big/capa-nova.jpg';
const ALFA = { id: 'alfa', igdbId: 8001 };
const BETA = { id: 'beta', igdbId: 8002 };

function row(
  { id, igdbId }: typeof ALFA,
  createdAt: string,
): Record<string, unknown> & { id: string } {
  return {
    id,
    title: `Jogo ${id}`,
    platform: 'switch',
    igdb_id: igdbId,
    cover_url: null,
    release_precision: 'tbd',
    release_date: null,
    ownership: 'NAO_TENHO',
    subscription_service: null,
    subscription_service_name: null,
    subscription_ends_on: null,
    watch_year: null,
    purchase_planned: null,
    purchased_on: null,
    backlog_status: null,
    backlog_added_at: null,
    category_genre: 'adventure',
    account_category_id: null,
    locked_fields: [],
    started_on: null,
    abandoned_month: null,
    pre_completion_status: null,
    game_completions: [],
    refreshed_at: null,
    failed_sources: [],
    release_origin: null,
    release_history: [],
    critic_score: null,
    critic_score_origin: null,
    metacritic_slug: null,
    playtime_main: null,
    playtime_main_extra: null,
    playtime_origin: null,
    hltb_id: null,
    created_at: createdAt,
    updated_at: createdAt,
  };
}

/** IGDB ids asked to `/api/game-data`, in order. */
let calls: number[];
/** Answers the first call, which stays waiting until then. */
let answerFirst: (response: Response) => void;

beforeEach(() => {
  window.localStorage.clear();
  seedSignedInSession();
  calls = [];
  const first = new Promise<Response>((resolve) => {
    answerFirst = resolve;
  });
  // newest first, as the collection is read
  const rows = [
    row(BETA, '2026-12-02T12:00:00Z'),
    row(ALFA, '2026-12-01T12:00:00Z'),
  ];
  server.use(
    http.get('*/api/game-data', ({ request }) => {
      calls.push(Number(new URL(request.url).searchParams.get('igdbId')));
      return calls.length === 1 ? first : found();
    }),
    http.get('*/rest/v1/games', ({ request }) => {
      const id = new URL(request.url).searchParams.get('id');
      return HttpResponse.json(
        id === null ? rows : rows.filter((item) => `eq.${item.id}` === id),
      );
    }),
    http.patch('*/rest/v1/games', async ({ request }) => {
      const id = new URL(request.url).searchParams.get('id');
      const target = rows.find((item) => `eq.${item.id}` === id);
      if (target === undefined) return HttpResponse.json([]);
      Object.assign(target, await request.json());
      return HttpResponse.json([{ id: target.id }]);
    }),
  );
});

afterEach(() => {
  act(dropRefreshAll);
});

/** The answer that gives the game a new cover. */
function found(): Response {
  return new HttpResponse(
    gameDataOk({ coverUrl: COVER, genres: ['adventure'] }),
    { headers: { 'content-type': 'application/json' } },
  );
}

/** Starts the refresh of Alfa by itself and, with it waiting, the Atualizar tudo. */
async function startBoth(): Promise<{
  state: () => ReturnType<typeof useRefreshAll>;
}> {
  const client = new QueryClient();
  const { result } = renderHook(
    () => ({
      refresh: useBackgroundRefresh(),
      start: useStartRefreshAll(),
      state: useRefreshAll(),
    }),
    {
      wrapper: ({ children }: PropsWithChildren) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  act(() => {
    result.current.refresh(ALFA);
  });
  await waitFor(() => {
    expect(calls).toEqual([ALFA.igdbId]);
  });
  act(() => {
    result.current.start(null);
  });
  await waitFor(() => {
    expect(result.current.state).toMatchObject({
      status: 'running',
      current: 1,
      total: 2,
    });
  });
  return { state: () => result.current.state };
}

const refreshed = (id: string): unknown => ({
  gameId: id,
  title: `Jogo ${id}`,
  status: 'refreshed',
  changes: [{ kind: 'cover' }],
  failures: [],
});

// Regression for review finding R-CODE-51 (F05 S8, S13, S15, S17): a game whose
// own refresh is in flight is waited for, not refreshed a second time.
describe('Atualizar tudo com a atualização de um jogo já em curso', () => {
  it('S13, R32: espera a atualização em curso, sem chamar de novo, e conta no resumo o que ela mudou', async () => {
    const { state } = await startBoth();
    const answeredAt = Date.now();
    let betaAt = 0;
    answerFirst(found());

    await waitFor(
      () => {
        expect(calls.length).toBeGreaterThan(1);
        betaAt = Date.now();
      },
      { timeout: 4_000 },
    );
    await waitFor(
      () => {
        expect(state().status).toBe('done');
      },
      { timeout: 4_000 },
    );

    expect(calls).toEqual([ALFA.igdbId, BETA.igdbId]);
    // the 1 s pause still counts from the end of the refresh waited for
    expect(betaAt - answeredAt).toBeGreaterThanOrEqual(950);
    expect(state()).toEqual({
      status: 'done',
      end: 'finished',
      done: 2,
      total: 2,
      results: [refreshed('alfa'), refreshed('beta')],
    });
  });

  it('S17: se a atualização em curso falha, é falha daquele jogo e os outros seguem', async () => {
    const { state } = await startBoth();
    answerFirst(HttpResponse.json({ error: 'internal' }, { status: 500 }));

    await waitFor(
      () => {
        expect(state().status).toBe('done');
      },
      { timeout: 4_000 },
    );

    expect(calls).toEqual([ALFA.igdbId, BETA.igdbId]);
    expect(state()).toMatchObject({
      end: 'finished',
      results: [
        { gameId: 'alfa', status: 'failed', reason: 'not-saved' },
        refreshed('beta'),
      ],
    });
  });

  it('S15: Cancelar durante a espera para depois daquele jogo, que conta no resumo', async () => {
    const { state } = await startBoth();
    act(cancelRefreshAll);
    expect(state()).toMatchObject({ status: 'running', cancelling: true });
    answerFirst(found());

    await waitFor(() => {
      expect(state().status).toBe('done');
    });

    expect(calls).toEqual([ALFA.igdbId]);
    expect(state()).toMatchObject({
      end: 'cancelled',
      done: 1,
      total: 2,
      results: [refreshed('alfa')],
    });
  });
});
