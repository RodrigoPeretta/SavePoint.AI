import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../support/e2e-fixtures';
import type { FreshAccount } from '../support/fresh-account';
import { insertGame, readGames, runnerYear } from '../support/games-db';
import { IGDB_COVER, routeCovers } from '../support/layout';
import { loginWithPassword } from '../support/login';
import {
  gameDataFailed,
  gameDataOk,
  igdbRow,
  navigateInApp,
  routeGameData,
  switchRelease,
} from '../support/refresh-mocks';

/**
 * Conventions the screen has to honour (the developer follows them or
 * disputes them with the tester):
 * - Configurações has a button named exactly "Atualizar todos os jogos" (while
 *   a sequence runs, "Atualizando…", not starting another);
 * - the bar shows "Atualizando <n> de <N>" with a "Cancelar" button, then the
 *   summary with "Ver mudanças" and "Fechar" (exact names), on every screen;
 * - the list of changes names each game by a link to its Detalhe;
 * - navigation links are named "Backlog", "Meus jogos", "De olho", "Zerados"
 *   and "Configurações".
 * The games are Switch games linked to IGDB, dated 15/03/2027 (origin worldwide).
 */

const Y = runnerYear();
const LATER = `${String(Y + 1)}-06-20`;
const ORIGINAL = `${String(Y + 1)}-03-15`;
const BASE_ID = 8000;
const MIN_GAP_MS = 950;

function button(page: Page | Locator, name: string): Locator {
  return page.getByRole('button', { name, exact: true });
}

function progress(page: Page, total: number): Locator {
  return page.getByText(new RegExp(`Atualizando \\d+ de ${String(total)}`));
}

function link(page: Page, name: string): Locator {
  return page.getByRole('link', { name, exact: true }).first();
}

interface Seeded {
  ids: string[];
  titles: string[];
}

/** `count` games linked to IGDB (ids 8001...), dated ORIGINAL, plus `plain` games without IGDB. */
async function seed(
  account: FreshAccount,
  count: number,
  plain = 0,
): Promise<Seeded> {
  const names = ['Alfa', 'Beta', 'Gama', 'Delta', 'Epsilon'];
  const ids: string[] = [];
  const titles: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const title = `Jogo ${names[index] ?? String(index)}`;
    titles.push(title);
    ids.push(
      await insertGame(
        account,
        igdbRow(BASE_ID + index + 1, {
          title,
          release_date: ORIGINAL,
          cover_url: IGDB_COVER,
        }),
      ),
    );
  }
  for (let index = 0; index < plain; index += 1) {
    await insertGame(account, {
      title: `Sem fonte ${String(index + 1)}`,
      category_genre: 'adventure',
    });
  }
  return { ids, titles };
}

/** The answer that gives every game a later date and keeps its cover. */
function later(): string {
  return gameDataOk({
    coverUrl: IGDB_COVER,
    genres: ['adventure'],
    releases: switchRelease(LATER),
  });
}

async function startFromSettings(page: Page): Promise<void> {
  await page.goto('/configuracoes');
  await button(page, 'Atualizar todos os jogos').click();
}

async function releaseDates(account: FreshAccount): Promise<(string | null)[]> {
  const rows = await readGames(account);
  return rows
    .filter((row) => row.igdb_id !== null)
    .map((row) => row.release_date as string | null);
}

test.describe('Atualizar todos', () => {
  test.setTimeout(90_000);

  // covers UI-ALL-01 (S13, S14, S16)
  test('S13: o progresso acompanha a navegação, as chamadas são uma por vez com 1 s entre elas e o botão não começa outro', async ({
    page,
    account,
  }) => {
    const { ids } = await seed(account, 4, 1);
    await routeCovers(page, 'red');
    const mock = await routeGameData(page, {
      delayMs: 500,
      answer: () => later(),
    });
    await loginWithPassword(page, account);
    const seen: number[] = [];
    const read = async (): Promise<void> => {
      const text = await progress(page, 4).first().textContent();
      seen.push(Number(/Atualizando (\d+) de/.exec(text ?? '')?.[1]));
    };

    await startFromSettings(page);
    await expect(progress(page, 4)).toBeVisible();
    await read();
    await link(page, 'Backlog').click();
    await expect(progress(page, 4)).toBeVisible();
    await read();
    await navigateInApp(page, `/jogos/${ids[0] ?? ''}`);
    // the second game starts only after 500 ms of mock plus the 1 s pause
    await expect(page.getByText(/Atualizando [2-4] de 4/)).toBeVisible();
    await read();
    await link(page, 'Configurações').click();
    const busy = button(page, 'Atualizando…');
    await expect(busy).toBeVisible();
    await busy.click({ force: true });

    await expect(button(page, 'Ver mudanças')).toBeVisible({ timeout: 30_000 });
    expect(seen).toEqual(seen.toSorted((a, b) => a - b));
    expect(seen.at(-1) ?? 0).toBeGreaterThan(seen[0] ?? 0);
    expect(mock.calls).toHaveLength(4);
    expect(mock.maxInFlight()).toBe(1);
    for (let index = 1; index < mock.calls.length; index += 1) {
      const gap =
        (mock.calls[index]?.startedAt ?? 0) -
        (mock.calls[index - 1]?.endedAt ?? 0);
      expect(
        gap,
        `intervalo antes da chamada ${String(index + 1)}`,
      ).toBeGreaterThanOrEqual(MIN_GAP_MS);
    }
    expect(await releaseDates(account)).toEqual([LATER, LATER, LATER, LATER]);
  });

  // covers UI-ALL-02 (S15, S18)
  test('S15: Cancelar para depois do jogo em curso, sem chamada nova, e o resumo começa por "Cancelado em"', async ({
    page,
    account,
  }) => {
    await seed(account, 4);
    await routeCovers(page, 'red');
    const mock = await routeGameData(page, {
      delayMs: 800,
      answer: () => later(),
    });
    await loginWithPassword(page, account);
    await startFromSettings(page);
    await expect.poll(() => mock.calls.length).toBe(2);

    await button(page, 'Cancelar').click();

    await expect(page.getByText(/^Cancelado em/)).toBeVisible();
    await page.waitForTimeout(2_500);
    expect(mock.calls).toHaveLength(2);
    const dates = await releaseDates(account);
    expect(dates[0]).toBe(LATER);
    expect(dates.slice(2)).toEqual([ORIGINAL, ORIGINAL]);
  });

  // covers UI-ALL-03 (R32, S17, S18)
  test('S18: o resumo conta adiado, capa nova, sem IGDB e falha; a lista mostra cada jogo e o título abre o Detalhe', async ({
    page,
    account,
  }) => {
    const { ids } = await seed(account, 3, 1);
    await routeCovers(page, 'red');
    await routeGameData(page, {
      answer: (igdbId) => {
        if (igdbId === BASE_ID + 1) return later();
        if (igdbId === BASE_ID + 2) return gameDataFailed('source-down');
        return gameDataOk({
          coverUrl:
            'https://images.igdb.com/igdb/image/upload/t_cover_big/outra.jpg',
          genres: ['adventure'],
          releases: switchRelease(ORIGINAL),
        });
      },
    });
    await loginWithPassword(page, account);

    await startFromSettings(page);

    await expect(
      page.getByText('1 adiado · 1 capa nova · 1 sem IGDB · 1 falha'),
    ).toBeVisible({ timeout: 30_000 });
    await button(page, 'Ver mudanças').click();
    for (const title of [
      'Jogo Alfa',
      'Jogo Beta',
      'Jogo Gama',
      'Sem fonte 1',
    ]) {
      await expect(page.getByText(title).first()).toBeVisible();
    }
    await expect(page.getByText(/\(adiado\)/)).toBeVisible();
    await expect(page.getByText('Capa nova', { exact: true })).toBeVisible();

    await page.getByRole('link', { name: 'Jogo Alfa' }).click();

    await expect(page).toHaveURL(new RegExp(`/jogos/${ids[0] ?? ''}$`));
    await button(page, 'Fechar').click();
    await expect(button(page, 'Ver mudanças')).toHaveCount(0);
    await expect(
      page.getByText('1 adiado · 1 capa nova · 1 sem IGDB · 1 falha'),
    ).toHaveCount(0);
  });

  // covers UI-ALL-04 (S15)
  test('S15: recarregar a página no meio mantém o jogo atualizado, não chama mais nada e não mostra a faixa', async ({
    page,
    account,
  }) => {
    await seed(account, 4);
    await routeCovers(page, 'red');
    const mock = await routeGameData(page, {
      delayMs: 400,
      answer: () => later(),
    });
    await loginWithPassword(page, account);
    await startFromSettings(page);
    await expect
      .poll(async () => (await releaseDates(account))[0], { timeout: 15_000 })
      .toBe(LATER);

    await page.reload();

    await expect(
      page.getByRole('heading', { name: 'Configurações' }),
    ).toBeVisible();
    await page.waitForTimeout(500);
    const calls = mock.calls.length;
    await page.waitForTimeout(3_000);
    expect(mock.calls).toHaveLength(calls);
    await expect(page.getByText(/Atualizando \d+ de/)).toHaveCount(0);
    await expect(button(page, 'Ver mudanças')).toHaveCount(0);
    expect((await releaseDates(account))[0]).toBe(LATER);
  });

  // covers UI-ALL-04 (S15)
  test('S15: sair da conta no meio equivale a Cancelar, sem resumo e sem chamada nova', async ({
    page,
    account,
  }) => {
    await seed(account, 4);
    await routeCovers(page, 'red');
    const mock = await routeGameData(page, {
      delayMs: 400,
      answer: () => later(),
    });
    await loginWithPassword(page, account);
    await startFromSettings(page);
    await expect
      .poll(async () => (await releaseDates(account))[0], { timeout: 15_000 })
      .toBe(LATER);

    await button(page, 'Sair').click();

    await expect(page).toHaveURL(/\/entrar/);
    await page.waitForTimeout(500);
    const calls = mock.calls.length;
    await page.waitForTimeout(3_000);
    expect(mock.calls).toHaveLength(calls);
    await loginWithPassword(page, account);
    await expect(page.getByText(/Atualizando \d+ de/)).toHaveCount(0);
    await expect(button(page, 'Ver mudanças')).toHaveCount(0);
    expect((await releaseDates(account))[0]).toBe(LATER);
  });

  // covers UI-ALL-05 (S17)
  test('S17: perder a conexão depois do primeiro para a sequência e mostra "Sem conexão: parou em 1 de 4."', async ({
    page,
    account,
  }) => {
    await seed(account, 4);
    await routeCovers(page, 'red');
    const mock = await routeGameData(page, {
      delayMs: 300,
      answer: () => later(),
    });
    await loginWithPassword(page, account);
    await startFromSettings(page);
    await expect
      .poll(async () => (await releaseDates(account))[0], { timeout: 15_000 })
      .toBe(LATER);

    await page.context().setOffline(true);

    await expect(page.getByText('Sem conexão: parou em 1 de 4.')).toBeVisible({
      timeout: 15_000,
    });
    await page.context().setOffline(false);
    expect(mock.calls.length).toBeLessThan(4);
    expect((await releaseDates(account))[0]).toBe(LATER);
  });
});
