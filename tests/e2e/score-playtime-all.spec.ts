import type { Page } from '@playwright/test';
import { expect, test } from '../support/e2e-fixtures';
import type { FreshAccount } from '../support/fresh-account';
import { insertGame, readGames, updateGame } from '../support/games-db';
import { IGDB_COVER, routeCovers } from '../support/layout';
import { loginWithPassword } from '../support/login';
import {
  SOURCE_DOWN,
  SOURCE_NONE,
  gameDataOk,
  igdbRow,
  mockHltb,
  mockMetacritic,
  routeGameData,
  switchRelease,
} from '../support/refresh-mocks';
import { button } from '../support/score-playtime';

/**
 * F06 in the Atualizar tudo: the summary with scores and times, the site that
 * stops answering, the empty cases and a link changed in the middle. The
 * games are Switch games linked to IGDB (ids 8001...), dated like the answer
 * so the only changes are the score and the time. Conventions: see
 * `refresh-all.spec.ts` and `tests/support/score-playtime.ts`; the line about
 * a skipped site is shown by the strip of the summary itself.
 */

const BASE_ID = 8000;
const NAMES = ['Alfa', 'Beta', 'Gama', 'Delta', 'Epsilon'];

/** `count` games linked to IGDB, in order, with the release and cover of the answers. */
async function seed(
  account: FreshAccount,
  count: number,
  extra: (index: number) => Record<string, unknown> = () => ({}),
): Promise<string[]> {
  const ids: string[] = [];
  for (let index = 0; index < count; index += 1) {
    ids.push(
      await insertGame(
        account,
        igdbRow(BASE_ID + index + 1, {
          title: `Jogo ${NAMES[index] ?? String(index)}`,
          release_date: '2027-03-15',
          cover_url: IGDB_COVER,
          ...extra(index),
        }),
      ),
    );
  }
  return ids;
}

/** The answer with the sources as given and nothing else new. */
function answerWith(sources: Parameters<typeof gameDataOk>[0] = {}): string {
  return gameDataOk({
    coverUrl: IGDB_COVER,
    genres: ['adventure'],
    releases: switchRelease('2027-03-15'),
    ...sources,
  });
}

async function startFromSettings(page: Page): Promise<void> {
  await page.goto('/configuracoes');
  await button(page, 'Atualizar todos os jogos').click();
}

test.describe('Atualizar tudo: nota e tempo', () => {
  test.setTimeout(90_000);

  // covers UI-ALL-01 (S9)
  test('UI-ALL-01: o resumo conta notas novas, tempos atualizados e falhas, e "Ver mudanças" mostra o que cada jogo ganhou', async ({
    page,
    account,
  }) => {
    await seed(account, 3);
    await routeCovers(page, 'red');
    await routeGameData(page, {
      answer: (igdbId) => {
        if (igdbId === BASE_ID + 1) {
          return answerWith({
            metacritic: mockMetacritic('alfa', 93, { switch: 93 }),
            hltb: mockHltb(1001, 23.6, 48.7),
          });
        }
        if (igdbId === BASE_ID + 2) {
          return answerWith({
            metacritic: mockMetacritic('beta', 85, { switch: 85 }),
            hltb: SOURCE_DOWN,
          });
        }
        return answerWith({ metacritic: SOURCE_NONE, hltb: SOURCE_NONE });
      },
    });
    await loginWithPassword(page, account);

    await startFromSettings(page);

    await expect(
      page.getByText('2 notas novas · 1 tempo atualizado · 1 falha'),
    ).toBeVisible({ timeout: 30_000 });
    await button(page, 'Ver mudanças').click();
    await expect(page.getByText('Nota da crítica: 85')).toBeVisible();
    await expect(
      page.getByText('O HowLongToBeat não respondeu.'),
    ).toBeVisible();
    await expect(page.getByText('Nota da crítica: 93')).toBeVisible();
    await expect(
      page.getByText('Tempo: 48,7 h (Main + Extra) · 23,6 h (Main)'),
    ).toBeVisible();
  });

  // covers UI-ALL-02 (S10)
  test('UI-ALL-02: o site que parou de responder é pulado a partir do quarto jogo e o resumo diz isso uma vez; as notas dos cinco são gravadas', async ({
    page,
    account,
  }) => {
    await seed(account, 5);
    await routeCovers(page, 'red');
    const mock = await routeGameData(page, {
      answer: (igdbId, _index, call) =>
        answerWith({
          metacritic: mockMetacritic(`jogo-${String(igdbId)}`, 80, {
            switch: 80,
          }),
          hltb:
            call.skip?.includes('hltb') === true
              ? { status: 'skipped' }
              : SOURCE_DOWN,
        }),
    });
    await loginWithPassword(page, account);

    await startFromSettings(page);

    await expect(
      page.getByText(
        'O HowLongToBeat parou de responder e foi pulado em 2 jogos.',
      ),
    ).toHaveCount(1, { timeout: 45_000 });
    expect(mock.calls).toHaveLength(5);
    for (const index of [0, 1, 2]) {
      expect(mock.calls[index]?.skip ?? '').not.toContain('hltb');
    }
    for (const index of [3, 4]) {
      expect(mock.calls[index]?.skip ?? '').toContain('hltb');
    }
    const rows = await readGames(account);
    expect(rows.map((item) => item.critic_score)).toEqual([80, 80, 80, 80, 80]);
  });

  // covers UI-ALL-03 (R32)
  test('UI-ALL-03: conta vazia diz "Nenhum jogo para atualizar."', async ({
    page,
    account,
  }) => {
    const mock = await routeGameData(page, { answer: () => answerWith() });
    await loginWithPassword(page, account);

    await startFromSettings(page);

    await expect(page.getByText('Nenhum jogo para atualizar.')).toBeVisible();
    expect(mock.calls).toHaveLength(0);
  });

  // covers UI-ALL-03 (R32)
  test('UI-ALL-03: conta só com jogos sem IGDB mostra "2 sem IGDB" e não chama a /api', async ({
    page,
    account,
  }) => {
    for (const title of ['Sem Fonte 1', 'Sem Fonte 2']) {
      await insertGame(account, { title, category_genre: 'adventure' });
    }
    const mock = await routeGameData(page, { answer: () => answerWith() });
    await loginWithPassword(page, account);

    await startFromSettings(page);

    await expect(page.getByText('2 sem IGDB')).toBeVisible();
    expect(mock.calls).toHaveLength(0);
  });

  // covers UI-ALL-03
  test('UI-ALL-03: com a leitura dos jogos em erro diz "Não foi possível ler os jogos. Tente de novo."', async ({
    page,
    account,
  }) => {
    await seed(account, 1);
    await routeGameData(page, { answer: () => answerWith() });
    await loginWithPassword(page, account);
    await page.goto('/configuracoes');
    await expect(button(page, 'Atualizar todos os jogos')).toBeVisible();
    await page.route('**/rest/v1/games*', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: '{}',
      }),
    );

    await button(page, 'Atualizar todos os jogos').click();

    await expect(
      page.getByText('Não foi possível ler os jogos. Tente de novo.'),
    ).toBeVisible();
  });

  // covers UI-ALL-04 (S11)
  test('UI-ALL-04: o link trocado no meio da sequência vale: o pedido do segundo jogo leva o id novo e o tempo gravado é o dessa página', async ({
    page,
    account,
  }) => {
    const ids = await seed(account, 2, (index) =>
      index === 1
        ? {
            hltb_id: 100,
            playtime_main: 5,
            playtime_origin: 'hltb',
          }
        : {},
    );
    await routeCovers(page, 'red');
    const mock = await routeGameData(page, {
      delayMs: 200,
      answer: (_igdbId, _index, call) =>
        answerWith({
          hltb: mockHltb(call.hltb ?? 1, call.hltb === 200 ? 24 : 5, null),
        }),
    });
    await loginWithPassword(page, account);
    mock.hold();

    await startFromSettings(page);
    await expect.poll(() => mock.calls.length).toBe(1);
    await updateGame(account, ids[1] ?? '', { hltb_id: 200 });
    mock.release();

    await expect(button(page, 'Ver mudanças')).toBeVisible({ timeout: 30_000 });
    expect(mock.calls).toHaveLength(2);
    expect(mock.calls[1]?.hltb).toBe(200);
    const saved = (await readGames(account)).find((item) => item.id === ids[1]);
    expect(saved).toMatchObject({ hltb_id: 200, playtime_main: 24 });
  });
});
