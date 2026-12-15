import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../support/e2e-fixtures';
import {
  createFreshAccount,
  deleteFreshAccount,
  type FreshAccount,
} from '../support/fresh-account';
import {
  insertCategory,
  insertGame,
  readCategories,
  readGames,
  runnerToday,
  runnerYear,
  setMyPlatforms,
} from '../support/games-db';
import { collectErrors, loginWithPassword } from '../support/login';

/**
 * Selectors follow the contract texts. Conventions the screen has to honour
 * (the developer follows them or disputes them with the tester):
 * - search field labelled "Buscar jogo"; platform chips are radios of a radiogroup;
 * - a result is a button whose name contains the title;
 * - platform, category, service and release kind are native selects labelled
 *   "Plataforma", "Categoria", "Serviço" and "Lançamento";
 * - destination is a radiogroup "Destino"; the Backlog ownership is a radiogroup
 *   "Posse"; "Ano da lista", "Nome do serviço" and "Nome da categoria" are text fields;
 * - the manual form has the fields "Título", "Trimestre" (T1-T4) and "Ano".
 */

const FIXTURES = resolve(process.cwd(), 'tests/fixtures/games-search');
const ONE_PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

function fixture(name: string): string {
  return readFileSync(resolve(FIXTURES, name), 'utf8');
}

interface SearchCall {
  url: URL;
  authorization: string | null;
}

/** Answers `/api/games-search` with a fixture and records every call. */
async function mockSearch(
  page: Page,
  answer: { status: number; body: string } = {
    status: 200,
    body: fixture('zelda.json'),
  },
  delayMs = 0,
): Promise<SearchCall[]> {
  const calls: SearchCall[] = [];
  await page.route('**/api/games-search*', async (route) => {
    const request = route.request();
    calls.push({
      url: new URL(request.url()),
      authorization: request.headers().authorization ?? null,
    });
    if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
    await route.fulfill({
      status: answer.status,
      contentType: 'application/json',
      body: answer.body,
    });
  });
  // Covers load from the IGDB image host: keep the console free of network errors.
  await page.route('https://images.igdb.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: ONE_PIXEL_PNG,
    }),
  );
  return calls;
}

async function openAdd(page: Page, account: FreshAccount): Promise<void> {
  await loginWithPassword(page, account);
  await page.goto('/adicionar');
  await expect(page.getByLabel('Buscar jogo')).toBeVisible();
}

async function searchZelda(page: Page): Promise<void> {
  await page.getByLabel('Buscar jogo').fill('zelda');
  await expect(page.getByRole('button', { name: /Z1/ })).toBeVisible();
}

async function openResult(page: Page, title: string): Promise<void> {
  await searchZelda(page);
  await page.getByRole('button', { name: new RegExp(title) }).click();
  await expect(page.getByLabel('Plataforma', { exact: true })).toBeVisible();
}

function destination(page: Page, name: string): Locator {
  return page
    .getByRole('radiogroup', { name: 'Destino' })
    .getByRole('radio', { name, exact: true });
}

function save(page: Page): Locator {
  return page.getByRole('button', { name: 'Salvar', exact: true });
}

function gameUrl(): RegExp {
  return /\/jogos\/[0-9a-f-]{36}$/;
}

async function optionsOf(select: Locator): Promise<string[]> {
  return (await select.locator('option').allTextContents())
    .map((text) => text.trim())
    .filter((text) => text !== '');
}

async function sessionToken(page: Page): Promise<string> {
  return page.evaluate(() => {
    const key = Object.keys(window.localStorage).find((name) =>
      /^sb-.*-auth-token$/.test(name),
    );
    const session = JSON.parse(
      window.localStorage.getItem(key ?? '') ?? 'null',
    ) as { access_token: string };
    return session.access_token;
  });
}

const Z1_ROW = {
  title: 'Z1',
  platform: 'switch',
  igdb_id: 101,
  release_precision: 'day',
  release_date: '2027-03-15',
  ownership: 'DE_OLHO',
  watch_year: 2027,
};

test.describe('Adicionar jogo: busca', () => {
  // covers UI-SEARCH-01 (S5, S6, S17)
  test('digitar mostra Buscando…, depois os resultados com capa, ano e plataformas, e manda o token da sessão', async ({
    page,
    account,
  }) => {
    const calls = await mockSearch(page, undefined, 600);
    await openAdd(page, account);

    await page.getByLabel('Buscar jogo').fill('zelda');

    await expect(page.getByText('Buscando…')).toBeVisible();
    await expect(page.getByRole('button', { name: /Z1/ })).toBeVisible();
    const z1 = page.getByRole('button', { name: /Z1/ });
    await expect(z1.getByRole('img')).toBeVisible();
    await expect(z1).toContainText('2027');
    // F17: the platforms are badges (symbol + abbreviation); the name is read by the accessible name.
    await expect(z1).toHaveAccessibleName(/Switch/);
    await expect(z1).toHaveAccessibleName(/PS5/);
    const z2 = page.getByRole('button', { name: /Z2/ });
    await expect(z2).toContainText('Sem data');
    await expect(z2.getByRole('img')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Z[123]/ })).toHaveCount(3);

    expect(calls.at(-1)?.url.searchParams.get('q')).toBe('zelda');
    expect(calls.at(-1)?.url.searchParams.has('platform')).toBe(false);
    expect(calls.at(-1)?.authorization).toBe(
      `Bearer ${await sessionToken(page)}`,
    );
    // F17: the chips carry a symbol; the accessible name is still only the name.
    const chips = page.getByRole('radio');
    await expect(chips).toHaveCount(6);
    for (const [index, name] of [
      'Todas',
      'Switch',
      'Switch 2',
      'PS5',
      'PC',
      '3DS',
    ].entries()) {
      await expect(chips.nth(index)).toHaveAccessibleName(name);
    }
    await expect(page.getByRole('radio', { name: 'Todas' })).toBeChecked();
  });

  // covers UI-SEARCH-02
  test('o chip de plataforma refaz a busca filtrada', async ({
    page,
    account,
  }) => {
    const calls = await mockSearch(page);
    await openAdd(page, account);
    await searchZelda(page);

    await page.getByRole('radio', { name: 'PS5', exact: true }).click();

    await expect
      .poll(() => calls.at(-1)?.url.searchParams.get('platform'))
      .toBe('ps5');
    expect(calls.at(-1)?.url.searchParams.get('q')).toBe('zelda');
    await expect(
      page.getByRole('radio', { name: 'PS5', exact: true }),
    ).toBeChecked();
    await expect(page.getByRole('radio', { name: 'Todas' })).not.toBeChecked();
  });

  // covers UI-SEARCH-03
  test('com 1 letra não busca', async ({ page, account }) => {
    const calls = await mockSearch(page);
    await openAdd(page, account);

    await page.getByLabel('Buscar jogo').fill('z');

    await expect(page.getByText('Digite pelo menos 2 letras.')).toBeVisible();
    await page.waitForTimeout(900);
    expect(calls).toHaveLength(0);
  });

  // covers UI-SEARCH-04
  test('nenhum resultado mostra a mensagem e o botão Cadastrar sem IGDB', async ({
    page,
    account,
  }) => {
    await mockSearch(page, { status: 200, body: fixture('empty.json') });
    await openAdd(page, account);

    await page.getByLabel('Buscar jogo').fill('xyzxyz');

    await expect(page.getByText('Nenhum jogo encontrado.')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Cadastrar sem IGDB' }),
    ).toBeVisible();
  });

  // covers UI-SEARCH-05
  test('busca indisponível mostra o erro e o botão Cadastrar sem IGDB', async ({
    page,
    account,
  }) => {
    await mockSearch(page, {
      status: 503,
      body: JSON.stringify({ reason: 'source-down' }),
    });
    await openAdd(page, account);

    await page.getByLabel('Buscar jogo').fill('zelda');

    await expect(
      page.getByText(
        'Busca indisponível agora. Tente de novo ou cadastre sem IGDB.',
      ),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Cadastrar sem IGDB' }),
    ).toBeVisible();
  });
});

test.describe('Adicionar jogo: pelo IGDB', () => {
  test.beforeEach(async ({ page, account }) => {
    await mockSearch(page);
    await openAdd(page, account);
  });

  // covers UI-ADD-01 (S7, R11)
  test('R11: o formulário de Z1 traz título fixo, plataformas de Minhas plataformas, lançamento, categoria sugerida e nenhum destino', async ({
    page,
  }) => {
    await openResult(page, 'Z1');

    await expect(page.getByText('Z1', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Título')).toHaveCount(0);
    const platform = page.getByLabel('Plataforma', { exact: true });
    expect(await optionsOf(platform)).toEqual([
      'Switch',
      'Switch 2',
      'PS5',
      'PC',
      '3DS',
    ]);
    await expect(platform).toHaveValue('switch');
    await expect(page.getByText('15/03/2027')).toBeVisible();
    await expect(page.getByLabel('Categoria', { exact: true })).toHaveValue(
      'adventure',
    );
    await expect(
      page
        .getByRole('radiogroup', { name: 'Destino' })
        .getByRole('radio', { checked: true }),
    ).toHaveCount(0);
  });

  // covers UI-ADD-02 (R7, S8, S12)
  test('R7: De olho grava com o ano editado e abre o detalhe', async ({
    page,
    account,
  }) => {
    await openResult(page, 'Z1');
    await destination(page, 'De olho').check();
    const year = page.getByLabel('Ano da lista');
    await expect(year).toHaveValue('2027');

    await year.fill('2028');
    await save(page).click();

    await expect(page).toHaveURL(gameUrl());
    await expect(page.getByText('Z1').first()).toBeVisible();
    const rows = await readGames(account);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      igdb_id: 101,
      platform: 'switch',
      ownership: 'DE_OLHO',
      watch_year: 2028,
      release_precision: 'day',
      release_date: '2027-03-15',
      category_genre: 'adventure',
      backlog_status: null,
    });
  });

  // covers UI-ADD-03 (R7, S7)
  test('R7: trocar para uma plataforma sem data muda o lançamento para TBD e o ano para o seguinte', async ({
    page,
  }) => {
    await openResult(page, 'Z1');
    await destination(page, 'De olho').check();
    await expect(page.getByText('15/03/2027')).toBeVisible();

    await page.getByLabel('Plataforma', { exact: true }).selectOption('ps5');

    await expect(page.getByText('TBD', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Ano da lista')).toHaveValue(
      String(runnerYear() + 1),
    );
  });

  // covers UI-ADD-04 (R8)
  test('R8: Meus jogos grava compra não planejada de hoje', async ({
    page,
    account,
  }) => {
    await openResult(page, 'Z3');
    await expect(page.getByLabel('Plataforma', { exact: true })).toHaveValue(
      'pc',
    );

    await destination(page, 'Meus jogos').check();
    await save(page).click();

    await expect(page).toHaveURL(gameUrl());
    const rows = await readGames(account);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      ownership: 'COMPRADO',
      purchase_planned: false,
      purchased_on: runnerToday(),
      backlog_status: null,
      release_precision: 'quarter',
      release_date: '2026-07-01',
    });
  });

  // covers UI-ADD-05 (R9, S8, S11)
  test('R9: Assinatura pede o serviço e, com Outro, o nome', async ({
    page,
    account,
  }) => {
    await openResult(page, 'Z1');
    await destination(page, 'Assinatura').check();

    await save(page).click();
    await expect(page.getByText('Escolha o serviço.')).toBeVisible();
    expect(await readGames(account)).toHaveLength(0);

    await page
      .getByLabel('Serviço', { exact: true })
      .selectOption({ label: 'Outro' });
    await save(page).click();
    await expect(page.getByText('Informe o nome do serviço.')).toBeVisible();
    expect(await readGames(account)).toHaveLength(0);

    await page.getByLabel('Nome do serviço').fill('Apple Arcade');
    await save(page).click();

    await expect(page).toHaveURL(gameUrl());
    const rows = await readGames(account);
    expect(rows[0]).toMatchObject({
      ownership: 'ASSINATURA',
      subscription_service: 'OUTRO',
      subscription_service_name: 'Apple Arcade',
    });
  });

  // covers UI-ADD-06 (R10)
  test('R10: Backlog pergunta a posse com Comprado marcado e grava Na fila', async ({
    page,
    account,
  }) => {
    await openResult(page, 'Z1');

    await destination(page, 'Backlog').check();

    const ownership = page.getByRole('radiogroup', { name: 'Posse' });
    await expect(
      ownership.getByRole('radio', { name: 'Comprado' }),
    ).toBeChecked();
    await expect(
      ownership.getByRole('radio', { name: 'Assinatura' }),
    ).toBeVisible();
    await ownership.getByRole('radio', { name: 'Não tenho' }).check();
    await save(page).click();

    await expect(page).toHaveURL(gameUrl());
    const rows = await readGames(account);
    expect(rows[0]).toMatchObject({
      backlog_status: 'NA_FILA',
      ownership: 'NAO_TENHO',
    });
    expect(rows[0]?.backlog_added_at).not.toBeNull();
  });

  // covers UI-ADD-07 (R12, S9)
  test('R12: criar uma categoria nova a seleciona e o jogo a usa', async ({
    page,
    account,
  }) => {
    await openResult(page, 'Z1');
    await destination(page, 'De olho').check();
    const category = page.getByLabel('Categoria', { exact: true });

    await category.selectOption({ label: 'Nova categoria…' });
    await page.getByLabel('Nome da categoria').fill('Roguelike');
    await page.getByRole('button', { name: 'Criar', exact: true }).click();

    await expect(category.locator('option:checked')).toHaveText('Roguelike');
    const labels = await optionsOf(category);
    expect(labels.indexOf('Roguelike')).toBeGreaterThan(
      labels.indexOf('Visual novel'),
    );
    await save(page).click();
    await expect(page).toHaveURL(gameUrl());
    const categories = await readCategories(account);
    expect(categories.map((c) => c.name)).toEqual(['Roguelike']);
    const rows = await readGames(account);
    expect(rows[0]).toMatchObject({
      account_category_id: categories[0]?.id,
      category_genre: null,
    });
  });

  // covers UI-ADD-08 (R12)
  test('R12: categoria nova com nome existente seleciona a existente e não cria outra', async ({
    page,
    account,
  }) => {
    await openResult(page, 'Z1');
    const category = page.getByLabel('Categoria', { exact: true });
    await category.selectOption('rpg');

    await category.selectOption({ label: 'Nova categoria…' });
    await page.getByLabel('Nome da categoria').fill('aventura');
    await page.getByRole('button', { name: 'Criar', exact: true }).click();

    await expect(page.getByText('Essa categoria já existe.')).toBeVisible();
    await expect(category.locator('option:checked')).toHaveText('Aventura');
    expect(await readCategories(account)).toHaveLength(0);
  });
});

// covers UI-ADD-09 (R5)
test('R5: plataforma removida de Minhas plataformas não é oferecida', async ({
  page,
  account,
}) => {
  await setMyPlatforms(account, ['switch', 'switch2', 'ps5', '3ds']);
  await mockSearch(page);
  await openAdd(page, account);
  await searchZelda(page);

  await expect(
    page.getByRole('radio', { name: 'PC', exact: true }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: /Z3/ }).click();

  const platform = page.getByLabel('Plataforma', { exact: true });
  expect(await optionsOf(platform)).not.toContain('PC');
  await expect(platform).toHaveValue('');
});

test.describe('Adicionar jogo: cadastrar sem IGDB', () => {
  test.beforeEach(async ({ page, account }) => {
    await mockSearch(page);
    await openAdd(page, account);
    await page.getByRole('button', { name: 'Cadastrar sem IGDB' }).click();
  });

  // covers UI-MANUAL-01 (S10)
  test('salva com lançamento em trimestre e mostra T3 2027 no detalhe', async ({
    page,
    account,
  }) => {
    await page.getByLabel('Título', { exact: true }).fill('Jogo Anunciado');
    await page
      .getByLabel('Plataforma', { exact: true })
      .selectOption('switch2');
    await page
      .getByLabel('Lançamento', { exact: true })
      .selectOption({ label: 'Trimestre' });
    await page
      .getByLabel('Trimestre', { exact: true })
      .selectOption({ label: 'T3' });
    await page.getByLabel('Ano', { exact: true }).fill('2027');
    await page
      .getByLabel('Categoria', { exact: true })
      .selectOption({ label: 'Estratégia' });
    await destination(page, 'De olho').check();

    await save(page).click();

    await expect(page).toHaveURL(gameUrl());
    await expect(page.getByText('T3 2027').first()).toBeVisible();
    const rows = await readGames(account);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      igdb_id: null,
      cover_url: null,
      title: 'Jogo Anunciado',
      platform: 'switch2',
      release_precision: 'quarter',
      release_date: '2027-07-01',
      category_genre: 'strategy',
      watch_year: 2027,
    });
  });

  // covers UI-MANUAL-02 (S8, S11)
  test('formulário vazio mostra as cinco mensagens e não grava', async ({
    page,
    account,
  }) => {
    await save(page).click();

    for (const message of [
      'Informe o título.',
      'Escolha a plataforma.',
      'Informe o lançamento.',
      'Escolha a categoria.',
      'Escolha o destino.',
    ]) {
      await expect(page.getByText(message)).toBeVisible();
    }
    expect(await readGames(account)).toHaveLength(0);
  });
});

test.describe('Adicionar jogo: duplicado', () => {
  // covers UI-DUP-01 (R16, S13)
  test('R16: "Abrir o existente" vai ao jogo já cadastrado, sem gravar', async ({
    page,
    account,
  }) => {
    const existing = await insertGame(account, Z1_ROW);
    await mockSearch(page);
    await openAdd(page, account);
    await openResult(page, 'Z1');
    await destination(page, 'De olho').check();

    await save(page).click();
    await expect(
      page.getByRole('dialog').getByText('Você já cadastrou Z1 em Switch.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Abrir o existente' }).click();

    await expect(page).toHaveURL(new RegExp(`/jogos/${existing}$`));
    expect(await readGames(account)).toHaveLength(1);
  });

  // covers UI-DUP-02
  test('R16: "Cadastrar mesmo assim" grava o segundo e abre o novo', async ({
    page,
    account,
  }) => {
    const existing = await insertGame(account, Z1_ROW);
    await mockSearch(page);
    await openAdd(page, account);
    await openResult(page, 'Z1');
    await destination(page, 'De olho').check();

    await save(page).click();
    await page.getByRole('button', { name: 'Cadastrar mesmo assim' }).click();

    await expect(page).toHaveURL(gameUrl());
    await expect(page).not.toHaveURL(new RegExp(`/jogos/${existing}$`));
    const rows = await readGames(account);
    expect(rows).toHaveLength(2);
    expect(
      rows.every((row) => row.igdb_id === 101 && row.platform === 'switch'),
    ).toBe(true);
  });

  // covers UI-DUP-03 (R16)
  test('R16: o cadastro manual compara o título normalizado na mesma plataforma', async ({
    page,
    account,
  }) => {
    await insertGame(account, {
      title: 'The Legend of Zelda',
      platform: 'switch',
      igdb_id: 1001,
    });
    await mockSearch(page);
    await openAdd(page, account);
    await page.getByRole('button', { name: 'Cadastrar sem IGDB' }).click();
    await page
      .getByLabel('Título', { exact: true })
      .fill('  the legend of  zelda ');
    await page.getByLabel('Plataforma', { exact: true }).selectOption('switch');
    await page
      .getByLabel('Lançamento', { exact: true })
      .selectOption({ label: 'TBD' });
    await page
      .getByLabel('Categoria', { exact: true })
      .selectOption('adventure');
    await destination(page, 'De olho').check();

    await save(page).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByLabel('Plataforma', { exact: true }).selectOption('ps5');
    await save(page).click();

    await expect(page).toHaveURL(gameUrl());
    const rows = await readGames(account);
    expect(rows.map((row) => row.platform).toSorted()).toEqual([
      'ps5',
      'switch',
    ]);
  });

  // covers UI-DUP-05 (R16)
  test('R16: jogo do IGDB avisa sobre cadastro manual com o mesmo título', async ({
    page,
    account,
  }) => {
    await insertGame(account, { ...Z1_ROW, title: 'z1', igdb_id: null });
    await mockSearch(page);
    await openAdd(page, account);
    await openResult(page, 'Z1');
    await destination(page, 'De olho').check();

    await save(page).click();

    await expect(
      page.getByRole('dialog').getByText('Você já cadastrou z1 em Switch.'),
    ).toBeVisible();
    expect(await readGames(account)).toHaveLength(1);
  });

  // covers UI-DUP-04 (S13, S20)
  test('fechar o diálogo com Esc volta ao formulário preenchido, sem gravar, e devolve o foco a Salvar', async ({
    page,
    account,
  }) => {
    await insertGame(account, Z1_ROW);
    await mockSearch(page);
    await openAdd(page, account);
    await openResult(page, 'Z1');
    await destination(page, 'De olho').check();
    await save(page).click();
    await expect(page.getByRole('dialog')).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(destination(page, 'De olho')).toBeChecked();
    await expect(page.getByLabel('Plataforma', { exact: true })).toHaveValue(
      'switch',
    );
    expect(await readGames(account)).toHaveLength(1);
    await expect(save(page)).toBeFocused();
  });
});

test.describe('Adicionar jogo: gravação', () => {
  // covers UI-SAVE-01 (S12)
  test('falha ao gravar mostra o erro e mantém o formulário', async ({
    page,
    account,
  }) => {
    await mockSearch(page);
    await page.route('**/rest/v1/games*', async (route) => {
      if (route.request().method() === 'GET') {
        await route.continue();
      } else {
        await route.fulfill({ status: 500, body: '{"message":"falha"}' });
      }
    });
    await openAdd(page, account);
    await openResult(page, 'Z1');
    await destination(page, 'De olho').check();

    await save(page).click();

    await expect(
      page.getByText('Não foi possível salvar. Tente de novo.'),
    ).toBeVisible();
    await expect(destination(page, 'De olho')).toBeChecked();
    await expect(page).toHaveURL(/\/adicionar$/);
    expect(await readGames(account)).toHaveLength(0);
  });

  // covers UI-SAVE-02 (S12)
  test('sem internet Salvar fica desabilitado e a faixa aparece', async ({
    page,
    context,
    account,
  }) => {
    await mockSearch(page);
    await openAdd(page, account);
    await openResult(page, 'Z1');
    await destination(page, 'De olho').check();

    await context.setOffline(true);

    await expect(save(page)).toBeDisabled();
    await expect(page.getByRole('alert')).toHaveText(
      'Sem conexão. O SavePoint precisa de internet para funcionar.',
    );
  });
});

test.describe('Detalhe provisório do jogo', () => {
  // covers UI-DETAIL-01 (S14)
  test('mostra o jogo salvo com plataforma, posse, backlog, categoria e lançamento', async ({
    page,
    account,
  }) => {
    const categoryId = await insertCategory(account, 'Roguelike');
    const id = await insertGame(account, {
      title: 'Jogo do Detalhe',
      platform: 'ps5',
      release_precision: 'month',
      release_date: '2027-05-01',
      ownership: 'ASSINATURA',
      subscription_service: 'GAME_PASS',
      backlog_status: 'NA_FILA',
      backlog_added_at: new Date().toISOString(),
      account_category_id: categoryId,
    });
    await loginWithPassword(page, account);

    await page.goto(`/jogos/${id}`);

    await expect(page.getByText('Jogo do Detalhe').first()).toBeVisible();
    await expect(page.getByText('PS5', { exact: true })).toBeVisible();
    await expect(page.getByText('Assinatura · Game Pass')).toBeVisible();
    await expect(page.getByText('Na fila')).toBeVisible();
    await expect(page.getByText('Roguelike')).toBeVisible();
    await expect(page.getByText('mai/2027').first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Voltar' })).toBeVisible();
  });

  // covers UI-DETAIL-02
  test('jogo inexistente ou de outra conta mostra Jogo não encontrado.', async ({
    page,
    account,
  }) => {
    const other = await createFreshAccount();
    try {
      const othersGame = await insertGame(other, {});
      await loginWithPassword(page, account);

      for (const id of ['11111111-2222-4333-8444-555555555555', othersGame]) {
        await page.goto(`/jogos/${id}`);
        await expect(page.getByText('Jogo não encontrado.')).toBeVisible();
        await expect(
          page.getByRole('link', { name: 'Backlog' }).first(),
        ).toBeVisible();
      }
    } finally {
      await deleteFreshAccount(other);
    }
  });
});

interface Audit {
  unnamed: string[];
  unreached: string[];
}

/** Controls without an accessible name, and controls the Tab key never reaches. */
async function auditControls(page: Page, scope: string): Promise<Audit> {
  const total = await page.evaluate((root) => {
    const container = document.querySelector(root) ?? document.body;
    const items = Array.from(
      container.querySelectorAll<HTMLElement>(
        'button, input:not([type=radio]), select, textarea, a[href]',
      ),
    ).filter((el) => el.getClientRects().length > 0);
    items.forEach((el, index) => {
      el.setAttribute('data-audit', String(index));
    });
    return items.length;
  }, scope);
  const unnamed = await page.evaluate((root) => {
    const container = document.querySelector(root) ?? document.body;
    return Array.from(container.querySelectorAll<HTMLElement>('[data-audit]'))
      .filter((el) => {
        const labels = (el as Partial<HTMLInputElement>).labels;
        const text =
          el.getAttribute('aria-label') ??
          el.getAttribute('title') ??
          (labels !== undefined && labels !== null && labels.length > 0
            ? labels[0]?.textContent
            : null) ??
          el.textContent;
        return text.trim() === '';
      })
      .map((el) => el.outerHTML.slice(0, 80));
  }, scope);
  const reached = new Set<string>();
  for (let step = 0; step < total + 10; step += 1) {
    await page.keyboard.press('Tab');
    const index = await page.evaluate(
      () => document.activeElement?.getAttribute('data-audit') ?? null,
    );
    if (index !== null) reached.add(index);
  }
  const unreached = Array.from({ length: total }, (_, i) => String(i)).filter(
    (i) => !reached.has(i),
  );
  return { unnamed, unreached };
}

async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

// covers UI-LAYOUT-03 (S20)
test('S20: em 390x844 a busca, os formulários e o diálogo cabem sem rolagem lateral nem erro no console', async ({
  page,
  account,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await insertGame(account, Z1_ROW);
  await mockSearch(page);
  const errors = collectErrors(page);
  await openAdd(page, account);
  const clean: Audit = { unnamed: [], unreached: [] };

  await searchZelda(page);
  await expectNoHorizontalScroll(page);
  expect(await auditControls(page, 'body')).toEqual(clean);

  await page.getByRole('button', { name: /Z1/ }).click();
  await destination(page, 'Backlog').check();
  await page
    .getByRole('radiogroup', { name: 'Posse' })
    .getByRole('radio', { name: 'Assinatura' })
    .check();
  await page
    .getByLabel('Serviço', { exact: true })
    .selectOption({ label: 'Outro' });
  await expect(page.getByLabel('Nome do serviço')).toBeVisible();
  await expectNoHorizontalScroll(page);
  expect(await auditControls(page, 'body')).toEqual(clean);

  await page.reload();
  await page.getByRole('button', { name: 'Cadastrar sem IGDB' }).click();
  await expectNoHorizontalScroll(page);
  expect(await auditControls(page, 'body')).toEqual(clean);

  await page.reload();
  await openResult(page, 'Z1');
  await destination(page, 'De olho').check();
  await save(page).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectNoHorizontalScroll(page);
  expect(await auditControls(page, '[role=dialog]')).toEqual(clean);

  expect(errors).toEqual([]);
});
