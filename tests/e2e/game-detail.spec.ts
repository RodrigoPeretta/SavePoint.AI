import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../support/e2e-fixtures';
import type { FreshAccount } from '../support/fresh-account';
import {
  completeGame,
  insertGame,
  readCompletions,
  readGames,
  readReleaseHistory,
  runnerToday,
  updateGame,
} from '../support/games-db';
import { collectErrors, loginWithPassword } from '../support/login';

/**
 * Selectors follow the contract and spec texts. Conventions the screen has to
 * honour (the developer follows them or disputes them with the tester):
 * - the page buttons are named exactly "Editar", "Mudar posse", "Ligar ao IGDB",
 *   "Excluir jogo" and the backlog actions of spec 4.4; "Zerei" is matched with
 *   `exact` because "Desfazer Zerei" also contains it;
 * - the edit form (in place of the read view) has the fields "Título",
 *   "Plataforma", "Lançamento" (+ "Trimestre", "Ano"), "Capa", "Categoria",
 *   "Data de início" and "Salvar" / "Cancelar" buttons;
 * - the dialogs of Zerei and Abandonei have the selects "Mês" (values
 *   "01".."12") and "Ano" (the year number), the select "Nota" ("Sem nota",
 *   "0".."10"), the text area "Comentário" and a counter "<n>/140"; both save
 *   with "Salvar";
 * - Desfazer Zerei confirms with a button named exactly "Desfazer";
 * - Mudar posse has a radiogroup "Posse" (De olho, Comprado, Assinatura, Não
 *   tenho), the fields "Ano da lista", "Data da compra", "Serviço", "Nome do
 *   serviço", "Sai do catálogo em" and "Salvar";
 * - the section "Zeradas" is a list: every completion is a list item with
 *   its own "Editar" button; the timeline items are list items containing
 *   "registrado em".
 */

const FIXTURES = resolve(process.cwd(), 'tests/fixtures/games-search');
const ONE_PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);
const MONTHS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
] as const;

function fixture(name: string): string {
  return readFileSync(resolve(FIXTURES, name), 'utf8');
}

/** `2026-12-10` as `10/12/2026`. */
function br(date: string): string {
  const [year, month, day] = date.split('-');
  return `${day ?? ''}/${month ?? ''}/${year ?? ''}`;
}

interface MonthRef {
  year: number;
  month: number;
}

/** The runner's current month, or the one `back` months before it. */
function runnerMonth(back = 0): MonthRef {
  const now = new Date();
  const index = now.getFullYear() * 12 + now.getMonth() - back;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

function monthLabel(ref: MonthRef): string {
  return `${MONTHS[ref.month - 1] ?? ''}/${String(ref.year)}`;
}

function monthValue(ref: MonthRef): string {
  return String(ref.month).padStart(2, '0');
}

function monthStart(ref: MonthRef): string {
  return `${String(ref.year)}-${monthValue(ref)}-01`;
}

async function mockSearch(
  page: Page,
  answer: { status: number; body: string } = {
    status: 200,
    body: fixture('zelda.json'),
  },
): Promise<void> {
  await page.route('**/api/games-search*', (route) =>
    route.fulfill({
      status: answer.status,
      contentType: 'application/json',
      body: answer.body,
    }),
  );
  await page.route('https://images.igdb.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: ONE_PIXEL_PNG,
    }),
  );
}

/** A game with a category (the edit form refuses a game without one). */
async function addGame(
  account: FreshAccount,
  row: Record<string, unknown> = {},
): Promise<string> {
  return insertGame(account, { category_genre: 'adventure', ...row });
}

async function openDetail(
  page: Page,
  account: FreshAccount,
  id: string,
): Promise<void> {
  await loginWithPassword(page, account);
  await page.goto(`/jogos/${id}`);
}

function button(page: Page | Locator, name: string): Locator {
  return page.getByRole('button', { name, exact: true });
}

function dialog(page: Page): Locator {
  return page.getByRole('dialog');
}

function timeline(page: Page): Locator {
  return page.getByRole('listitem').filter({ hasText: 'registrado em' });
}

function completions(page: Page): Locator {
  return page.getByRole('listitem').filter({
    has: page.getByRole('button', { name: /Editar/ }),
  });
}

async function openEdit(page: Page): Promise<void> {
  await button(page, 'Editar').click();
  await expect(page.getByLabel('Título', { exact: true })).toBeVisible();
}

async function expectPersisted(
  account: FreshAccount,
  id: string,
  match: Record<string, unknown>,
): Promise<void> {
  const rows = await readGames(account);
  expect(rows.find((row) => row.id === id)).toMatchObject(match);
}

test.describe('Detalhe: leitura', () => {
  // covers UI-DETAIL-01 (S1, S3, R13)
  test('R13: mostra o jogo e a linha do tempo com o lançamento atual marcado', async ({
    page,
    account,
  }) => {
    const id = await insertGame(account, {
      title: 'Hollow Song',
      platform: 'switch',
      release_precision: 'year',
      release_date: '2026-01-01',
      ownership: 'COMPRADO',
      purchase_planned: true,
      purchased_on: '2026-11-02',
      backlog_status: 'JOGANDO',
      started_on: '2026-12-01',
      category_genre: 'rpg',
    });
    await updateGame(account, id, {
      release_precision: 'month',
      release_date: '2026-09-01',
    });
    await openDetail(page, account, id);

    await expect(page.getByText('Hollow Song').first()).toBeVisible();
    await expect(page.getByText('Switch', { exact: true })).toBeVisible();
    await expect(
      page.getByText('Comprado · 02/11/2026 · planejada'),
    ).toBeVisible();
    await expect(page.getByText('Jogando desde 01/12/2026')).toBeVisible();
    await expect(page.getByText('RPG', { exact: true })).toBeVisible();
    await expect(page.getByText('set/2026').first()).toBeVisible();
    await expect(page.getByText('Sem IGDB')).toBeVisible();

    await expect(
      page.getByRole('heading', { name: 'Histórico de lançamento' }),
    ).toBeVisible();
    await expect(timeline(page)).toHaveCount(2);
    await expect(timeline(page).first()).toContainText('2026');
    await expect(timeline(page).first()).not.toContainText('set/2026');
    await expect(timeline(page).first()).not.toContainText('atual');
    await expect(timeline(page).nth(1)).toContainText('set/2026');
    await expect(timeline(page).nth(1)).toContainText('atual');
    for (const index of [0, 1]) {
      await expect(timeline(page).nth(index)).toContainText(
        /registrado em \d{2}\/\d{2}\/\d{4}/,
      );
    }
    await expect(page.getByRole('button', { name: /^Destravar/ })).toHaveCount(
      0,
    );
  });

  // covers UI-DETAIL-02 (S13)
  test('jogo que não é da conta mostra Jogo não encontrado. e o link Backlog', async ({
    page,
    account,
  }) => {
    await loginWithPassword(page, account);

    await page.goto('/jogos/11111111-2222-4333-8444-555555555555');

    await expect(page.getByText('Jogo não encontrado.')).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Backlog' }).first(),
    ).toBeVisible();
  });
});

test.describe('Detalhe: edição e cadeado', () => {
  // covers UI-EDIT-01 (R13, R17, S4, S6)
  test('R17: editar o lançamento trava o campo e acrescenta ao histórico; o título não trava', async ({
    page,
    account,
  }) => {
    const id = await addGame(account, {
      title: 'Jogo Original',
      platform: 'ps5',
      release_precision: 'year',
      release_date: '2027-01-01',
    });
    await openDetail(page, account, id);

    await openEdit(page);
    await page.getByLabel('Título', { exact: true }).fill('Jogo Renomeado');
    await page
      .getByLabel('Lançamento', { exact: true })
      .selectOption({ label: 'Trimestre' });
    await page
      .getByLabel('Trimestre', { exact: true })
      .selectOption({ label: 'T2' });
    await page.getByLabel('Ano', { exact: true }).fill('2027');
    await button(page, 'Salvar').click();

    const check = async (): Promise<void> => {
      await expect(page.getByText('T2 2027').first()).toBeVisible();
      await expect(page.getByText('Jogo Renomeado').first()).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Destravar Lançamento' }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Destravar Título' }),
      ).toHaveCount(0);
      await expect(timeline(page)).toHaveCount(2);
      await expect(timeline(page).first()).toContainText('2027');
      await expect(timeline(page).first()).not.toContainText('T2 2027');
      await expect(timeline(page).nth(1)).toContainText('T2 2027');
      await expect(timeline(page).nth(1)).toContainText('atual');
    };
    await check();
    await page.reload();
    await check();
    await expectPersisted(account, id, {
      title: 'Jogo Renomeado',
      release_precision: 'quarter',
      release_date: '2027-04-01',
      locked_fields: ['release'],
    });
  });

  // covers UI-EDIT-02 (R17, S6)
  test('R17: destravar tira o cadeado e mantém o valor', async ({
    page,
    account,
  }) => {
    const id = await addGame(account, {
      release_precision: 'quarter',
      release_date: '2027-04-01',
      locked_fields: ['release', 'cover'],
    });
    await openDetail(page, account, id);
    await expect(
      page.getByRole('button', { name: 'Destravar Lançamento' }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Destravar Lançamento' }).click();

    await expect(
      page.getByRole('button', { name: 'Destravar Lançamento' }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Destravar Capa' }),
    ).toBeVisible();
    await expect(page.getByText('T2 2027').first()).toBeVisible();
    await page.reload();
    await expect(page.getByText('T2 2027').first()).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Destravar Lançamento' }),
    ).toHaveCount(0);
    await expectPersisted(account, id, {
      locked_fields: ['cover'],
      release_date: '2027-04-01',
    });
  });

  // covers UI-EDIT-03 (S5)
  test('S5: título vazio e capa sem https mostram as mensagens e não gravam', async ({
    page,
    account,
  }) => {
    const id = await addGame(account, { title: 'Intacto' });
    await openDetail(page, account, id);

    await openEdit(page);
    await page.getByLabel('Título', { exact: true }).fill('');
    await page.getByLabel('Capa', { exact: true }).fill('http://x.png');
    await button(page, 'Salvar').click();

    await expect(page.getByText('Informe o título.')).toBeVisible();
    await expect(
      page.getByText('Use um link https:// de até 500 caracteres.'),
    ).toBeVisible();
    await expect(page.getByLabel('Título', { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText('Intacto').first()).toBeVisible();
    await expectPersisted(account, id, { title: 'Intacto', cover_url: null });
  });

  // covers UI-EDIT-04 (S12)
  test('S12: falha ao gravar mostra Salvando…, depois o erro, e mantém o formulário', async ({
    page,
    account,
  }) => {
    const id = await addGame(account, { title: 'Falha' });
    await page.route('**/rest/v1/games*', async (route) => {
      if (route.request().method() === 'PATCH') {
        await new Promise((r) => setTimeout(r, 700));
        await route.fulfill({ status: 500, body: '{"message":"falha"}' });
      } else {
        await route.continue();
      }
    });
    await openDetail(page, account, id);
    await openEdit(page);
    await page.getByLabel('Título', { exact: true }).fill('Falha editada');

    await button(page, 'Salvar').click();

    const saving = page.getByRole('button', { name: 'Salvando…' });
    await expect(saving).toBeVisible();
    await expect(saving).toBeDisabled();
    await expect(
      page.getByText('Não foi possível salvar. Tente de novo.'),
    ).toBeVisible();
    await expect(page.getByLabel('Título', { exact: true })).toHaveValue(
      'Falha editada',
    );
    await expectPersisted(account, id, { title: 'Falha' });
  });
});

test.describe('Detalhe: ligar ao IGDB', () => {
  // covers UI-LINK-01 (R18, S7)
  test('R18: ligar preserva a categoria com cadeado e completa capa e lançamento', async ({
    page,
    account,
  }) => {
    const id = await addGame(account, {
      title: 'Meu Zelda',
      platform: 'switch',
      category_genre: 'adventure',
    });
    await mockSearch(page);
    await openDetail(page, account, id);

    await button(page, 'Ligar ao IGDB').click();
    await dialog(page).getByRole('button', { name: /Z1/ }).click();

    await expect(dialog(page)).toContainText('Capa: do IGDB');
    await expect(dialog(page)).toContainText('Lançamento: 15/03/2027 do IGDB');
    await expect(dialog(page)).toContainText('Categoria: mantida com cadeado');
    await button(dialog(page), 'Ligar').click();

    await expect(dialog(page)).toHaveCount(0);
    await expect(page.getByText('Meu Zelda').first()).toBeVisible();
    await expect(page.locator('img[src*="z1cover"]').first()).toBeAttached();
    await expect(page.getByText('15/03/2027').first()).toBeVisible();
    await expect(page.getByText('Aventura', { exact: true })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Destravar Categoria' }),
    ).toBeVisible();
    await expect(page.getByText('Ligado ao IGDB')).toBeVisible();
    await expect(button(page, 'Ligar ao IGDB')).toHaveCount(0);
    await expect(timeline(page)).toHaveCount(2);
    await expect(timeline(page).first()).toContainText('TBD');
    await expect(timeline(page).nth(1)).toContainText('15/03/2027');
    await expectPersisted(account, id, {
      igdb_id: 101,
      title: 'Meu Zelda',
      release_precision: 'day',
      release_date: '2027-03-15',
      category_genre: 'adventure',
      locked_fields: ['category'],
    });
  });

  // covers UI-LINK-02 (S7)
  test('S7: busca fora do ar mostra a mensagem e não grava nada', async ({
    page,
    account,
  }) => {
    const id = await addGame(account, { title: 'Sem Busca' });
    await mockSearch(page, {
      status: 503,
      body: JSON.stringify({ reason: 'source-down' }),
    });
    await openDetail(page, account, id);

    await button(page, 'Ligar ao IGDB').click();
    await dialog(page).getByLabel('Buscar jogo').fill('Sem Busca');

    await expect(dialog(page)).toContainText('Busca indisponível agora.');
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.getByText('Sem IGDB')).toBeVisible();
    await expectPersisted(account, id, { igdb_id: null });
  });

  // covers UI-LINK-03 (S7)
  test('S7: a busca abre com o título e a plataforma do jogo', async ({
    page,
    account,
  }) => {
    const id = await addGame(account, { title: 'Lantern', platform: 'pc' });
    await mockSearch(page);
    await openDetail(page, account, id);

    await button(page, 'Ligar ao IGDB').click();

    await expect(dialog(page).getByLabel('Buscar jogo')).toHaveValue('Lantern');
    await expect(
      dialog(page).getByRole('radio', { name: 'PC', exact: true }),
    ).toBeChecked();
  });
});

test.describe('Detalhe: backlog', () => {
  // covers UI-BACK-01 (R19)
  test('R19: dois jogos podem estar Jogando ao mesmo tempo, com a data de início', async ({
    page,
    account,
  }) => {
    const a = await addGame(account, {
      title: 'Jogo A',
      backlog_status: 'NA_FILA',
      backlog_added_at: new Date().toISOString(),
    });
    const b = await addGame(account, { title: 'Jogo B' });
    const since = `Jogando desde ${br(runnerToday())}`;
    await openDetail(page, account, a);

    await button(page, 'Começar a jogar').click();
    await expect(page.getByText(since)).toBeVisible();
    await page.goto(`/jogos/${b}`);
    await button(page, 'Começar a jogar').click();
    await expect(page.getByText(since)).toBeVisible();

    await page.goto(`/jogos/${a}`);
    await expect(page.getByText(since)).toBeVisible();
    const rows = await readGames(account);
    expect(rows.map((row) => row.backlog_status)).toEqual([
      'JOGANDO',
      'JOGANDO',
    ]);
  });

  // covers UI-BACK-02 (R20, S9)
  test('R20: Zerei começa no mês atual, recusa comentário de 141 e grava nota e comentário', async ({
    page,
    account,
  }) => {
    const id = await addGame(account, { backlog_status: 'JOGANDO' });
    await openDetail(page, account, id);
    const now = runnerMonth();

    await button(page, 'Zerei').click();

    await expect(dialog(page).getByLabel('Mês', { exact: true })).toHaveValue(
      monthValue(now),
    );
    await expect(dialog(page).getByLabel('Ano', { exact: true })).toHaveValue(
      String(now.year),
    );
    await expect(
      dialog(page)
        .getByLabel('Nota', { exact: true })
        .locator('option:checked'),
    ).toHaveText('Sem nota');
    await dialog(page)
      .getByLabel('Comentário', { exact: true })
      .fill('a'.repeat(141));
    await expect(dialog(page).getByText('141/140')).toBeVisible();
    await button(dialog(page), 'Salvar').click();
    await expect(
      dialog(page).getByText('Comentário com até 140 caracteres.'),
    ).toBeVisible();
    expect(await readCompletions(account, id)).toHaveLength(0);

    await dialog(page)
      .getByLabel('Comentário', { exact: true })
      .fill('a'.repeat(140));
    await expect(dialog(page).getByText('140/140')).toBeVisible();
    await dialog(page)
      .getByLabel('Nota', { exact: true })
      .selectOption({ label: '9' });
    await button(dialog(page), 'Salvar').click();

    await expect(dialog(page)).toHaveCount(0);
    await expect(
      page.getByText('Zerado', { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Zeradas' })).toBeVisible();
    await expect(completions(page)).toHaveCount(1);
    await expect(completions(page).first()).toContainText(monthLabel(now));
    await expect(completions(page).first()).toContainText('9/10');
    await expect(completions(page).first()).toContainText('a'.repeat(140));
    const saved = await readCompletions(account, id);
    expect(saved[0]).toMatchObject({
      completed_month: monthStart(now),
      rating: 9,
      comment: 'a'.repeat(140),
    });
  });

  // covers UI-BACK-03 (R20)
  test('R20: Zerei de jogo fora do backlog, sem nota nem comentário', async ({
    page,
    account,
  }) => {
    const id = await addGame(account, {
      ownership: 'COMPRADO',
      purchase_planned: false,
      purchased_on: '2026-12-01',
    });
    await openDetail(page, account, id);

    await button(page, 'Zerei').click();
    await button(dialog(page), 'Salvar').click();

    await expect(dialog(page)).toHaveCount(0);
    await expect(
      page.getByText('Zerado', { exact: true }).first(),
    ).toBeVisible();
    await expect(completions(page)).toHaveCount(1);
    await expect(completions(page).first()).toContainText(
      monthLabel(runnerMonth()),
    );
    await expect(completions(page).first()).not.toContainText('/10');
    const saved = await readCompletions(account, id);
    expect(saved[0]).toMatchObject({ rating: null, comment: null });
    await expectPersisted(account, id, {
      backlog_status: 'ZERADO',
      pre_completion_status: 'FORA',
    });
  });

  // covers UI-BACK-04 (R19, R21, S9)
  test('R21: Zerado oferece só Jogar de novo e Desfazer Zerei, e Desfazer volta a Na fila', async ({
    page,
    account,
  }) => {
    const id = await addGame(account, {
      backlog_status: 'NA_FILA',
      backlog_added_at: new Date().toISOString(),
    });
    await completeGame(account, id, { month: '2026-11-01', rating: 5 });
    await openDetail(page, account, id);

    await expect(button(page, 'Jogar de novo')).toBeVisible();
    await expect(button(page, 'Desfazer Zerei')).toBeVisible();
    for (const name of ['Tirar do backlog', 'Abandonei', 'Começar a jogar']) {
      await expect(button(page, name)).toHaveCount(0);
    }

    await button(page, 'Desfazer Zerei').click();
    await expect(dialog(page)).toContainText(
      'Desfazer a última zerada? O mês, a nota e o comentário dela serão apagados.',
    );
    await button(dialog(page), 'Desfazer').click();

    await expect(dialog(page)).toHaveCount(0);
    await expect(
      page.getByText('Na fila', { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Zeradas' })).toHaveCount(0);
    expect(await readCompletions(account, id)).toHaveLength(0);
  });

  // covers UI-BACK-05 (R20, S2)
  test('R20: Jogar de novo e Zerei geram uma zerada nova, a mais recente primeiro', async ({
    page,
    account,
  }) => {
    const id = await addGame(account);
    await completeGame(account, id, { month: '2025-06-01', rating: 7 });
    await openDetail(page, account, id);

    await button(page, 'Jogar de novo').click();
    await expect(page.getByText(/^Jogando desde/)).toBeVisible();
    await button(page, 'Zerei').click();
    await dialog(page)
      .getByLabel('Nota', { exact: true })
      .selectOption({ label: '9' });
    await button(dialog(page), 'Salvar').click();

    await expect(dialog(page)).toHaveCount(0);
    await expect(completions(page)).toHaveCount(2);
    await expect(completions(page).first()).toContainText(
      monthLabel(runnerMonth()),
    );
    await expect(completions(page).first()).toContainText('9/10');
    await expect(completions(page).nth(1)).toContainText('jun/2025');
    await expect(completions(page).nth(1)).toContainText('7/10');
    expect(await readCompletions(account, id)).toHaveLength(2);
  });

  // covers UI-BACK-06 (R22)
  test('R22: Abandonei grava o mês escolhido e nenhuma zerada; Pôr na fila tira o mês', async ({
    page,
    account,
  }) => {
    const id = await addGame(account, { backlog_status: 'JOGANDO' });
    await openDetail(page, account, id);
    const previous = runnerMonth(1);

    await button(page, 'Abandonei').click();
    await dialog(page)
      .getByLabel('Ano', { exact: true })
      .selectOption(String(previous.year));
    await dialog(page)
      .getByLabel('Mês', { exact: true })
      .selectOption(monthValue(previous));
    await button(dialog(page), 'Salvar').click();

    await expect(dialog(page)).toHaveCount(0);
    await expect(
      page.getByText(`Abandonado em ${monthLabel(previous)}`),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Zeradas' })).toHaveCount(0);
    expect(await readCompletions(account, id)).toHaveLength(0);
    await expectPersisted(account, id, {
      backlog_status: 'ABANDONADO',
      abandoned_month: monthStart(previous),
    });

    await button(page, 'Pôr na fila').click();

    await expect(
      page.getByText('Na fila', { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText(/Abandonado em/)).toHaveCount(0);
    await expectPersisted(account, id, {
      backlog_status: 'NA_FILA',
      abandoned_month: null,
    });
  });

  // covers UI-BACK-07 (R19)
  test('R19: Tirar do backlog deixa o jogo fora e oferece Pôr na fila, Começar a jogar e Zerei', async ({
    page,
    account,
  }) => {
    const id = await addGame(account, {
      backlog_status: 'NA_FILA',
      backlog_added_at: new Date().toISOString(),
    });
    await openDetail(page, account, id);

    await button(page, 'Tirar do backlog').click();

    await expect(page.getByText('Fora do backlog')).toBeVisible();
    for (const name of ['Pôr na fila', 'Começar a jogar', 'Zerei']) {
      await expect(button(page, name)).toBeVisible();
    }
    for (const name of ['Tirar do backlog', 'Abandonei']) {
      await expect(button(page, name)).toHaveCount(0);
    }
    await expectPersisted(account, id, {
      backlog_status: null,
      backlog_added_at: null,
    });
  });

  // covers UI-ZER-01 (S2, R20)
  test('R20: editar uma zerada muda nota e comentário e persiste', async ({
    page,
    account,
  }) => {
    const id = await addGame(account);
    await completeGame(account, id, { month: '2026-11-01' });
    await openDetail(page, account, id);

    await completions(page)
      .first()
      .getByRole('button', { name: /Editar/ })
      .click();
    await page.getByLabel('Nota', { exact: true }).selectOption({ label: '6' });
    await page.getByLabel('Comentário', { exact: true }).fill('Bom');
    await button(page, 'Salvar').click();

    await expect(completions(page).first()).toContainText('6/10');
    await expect(completions(page).first()).toContainText('Bom');
    await page.reload();
    await expect(completions(page).first()).toContainText('6/10');
    await expect(completions(page).first()).toContainText('Bom');
    const saved = await readCompletions(account, id);
    expect(saved[0]).toMatchObject({ rating: 6, comment: 'Bom' });
  });
});

test.describe('Detalhe: posse', () => {
  // covers UI-OWN-01 (R23, S8)
  test('R23: De olho para Comprado conta como planejada e não mexe no backlog', async ({
    page,
    account,
  }) => {
    const id = await addGame(account, {
      ownership: 'DE_OLHO',
      watch_year: 2027,
    });
    await openDetail(page, account, id);

    await button(page, 'Mudar posse').click();
    await dialog(page)
      .getByRole('radiogroup', { name: 'Posse' })
      .getByRole('radio', { name: 'Comprado', exact: true })
      .check();
    await button(dialog(page), 'Salvar').click();

    await expect(dialog(page)).toHaveCount(0);
    await expect(
      page.getByText(`Comprado · ${br(runnerToday())} · planejada`),
    ).toBeVisible();
    await expect(page.getByText('Fora do backlog')).toBeVisible();
    await expectPersisted(account, id, {
      ownership: 'COMPRADO',
      purchase_planned: true,
      purchased_on: runnerToday(),
      watch_year: 2027,
      backlog_status: null,
    });
  });

  // covers UI-OWN-02 (R23, R9, S8)
  test('R9: Assinatura exige o serviço e aceita a data de saída do catálogo', async ({
    page,
    account,
  }) => {
    const id = await addGame(account, {
      ownership: 'COMPRADO',
      purchase_planned: false,
      purchased_on: '2026-12-01',
    });
    await openDetail(page, account, id);

    await button(page, 'Mudar posse').click();
    await dialog(page)
      .getByRole('radiogroup', { name: 'Posse' })
      .getByRole('radio', { name: 'Assinatura', exact: true })
      .check();
    await button(dialog(page), 'Salvar').click();
    await expect(dialog(page).getByText('Escolha o serviço.')).toBeVisible();
    await expectPersisted(account, id, { ownership: 'COMPRADO' });

    await dialog(page)
      .getByLabel('Serviço', { exact: true })
      .selectOption({ label: 'Game Pass' });
    await dialog(page).getByLabel('Sai do catálogo em').fill('2027-01-31');
    await button(dialog(page), 'Salvar').click();

    await expect(dialog(page)).toHaveCount(0);
    await expect(
      page.getByText('Assinatura · Game Pass · sai em 31/01/2027'),
    ).toBeVisible();
    await expectPersisted(account, id, {
      ownership: 'ASSINATURA',
      subscription_service: 'GAME_PASS',
      subscription_ends_on: '2027-01-31',
      purchased_on: null,
    });
  });
});

test.describe('Detalhe: excluir e links', () => {
  // covers UI-DEL-01 (R24, S10, S13)
  test('R24: Excluir pede confirmação, apaga jogo, histórico e zeradas e volta ao Backlog', async ({
    page,
    account,
  }) => {
    const id = await addGame(account, { title: 'Old Quest' });
    await completeGame(account, id, { month: '2026-11-01' });
    await openDetail(page, account, id);

    await button(page, 'Excluir jogo').click();
    await expect(dialog(page)).toContainText('Excluir Old Quest?');
    await expect(dialog(page)).toContainText(
      'O jogo, o histórico de datas e as zeradas serão apagados e isso não pode ser desfeito.',
    );
    await button(dialog(page), 'Excluir').click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Backlog' })).toBeVisible();
    await page.goto(`/jogos/${id}`);
    await expect(page.getByText('Jogo não encontrado.')).toBeVisible();
    expect(await readGames(account)).toEqual([]);
    expect(await readReleaseHistory(account, id)).toEqual([]);
    expect(await readCompletions(account, id)).toEqual([]);
  });

  // covers UI-DEL-02 (R24, S10)
  test('R24: Cancelar não apaga', async ({ page, account }) => {
    const id = await addGame(account, { title: 'Old Quest' });
    await openDetail(page, account, id);

    await button(page, 'Excluir jogo').click();
    await expect(dialog(page)).toBeVisible();
    await button(dialog(page), 'Cancelar').click();

    await expect(dialog(page)).toHaveCount(0);
    await expect(page.getByText('Old Quest').first()).toBeVisible();
    await page.reload();
    await expect(page.getByText('Old Quest').first()).toBeVisible();
    expect(await readGames(account)).toHaveLength(1);
  });

  // covers UI-LINKS-01 (S11)
  test('S11: links externos por plataforma, em nova aba e com rel seguro', async ({
    page,
    account,
  }) => {
    const encoded = 'Zelda%3A%20Echoes';
    const expected: Record<string, Record<string, string>> = {
      switch: {
        Metacritic: `https://www.metacritic.com/search/${encoded}/`,
        HowLongToBeat: `https://howlongtobeat.com/?q=${encoded}`,
        'Deku Deals': `https://www.dekudeals.com/search?q=${encoded}`,
      },
      ps5: {
        Metacritic: `https://www.metacritic.com/search/${encoded}/`,
        HowLongToBeat: `https://howlongtobeat.com/?q=${encoded}`,
        'PS Store': `https://store.playstation.com/pt-br/search/${encoded}`,
      },
      pc: {
        Metacritic: `https://www.metacritic.com/search/${encoded}/`,
        HowLongToBeat: `https://howlongtobeat.com/?q=${encoded}`,
        Steam: `https://store.steampowered.com/search/?term=${encoded}`,
      },
    };
    const ids: Record<string, string> = {};
    for (const platform of Object.keys(expected)) {
      ids[platform] = await addGame(account, {
        title: 'Zelda: Echoes',
        platform,
      });
    }
    await loginWithPassword(page, account);

    for (const [platform, links] of Object.entries(expected)) {
      await page.goto(`/jogos/${ids[platform] ?? ''}`);
      for (const [name, href] of Object.entries(links)) {
        const link = page.getByRole('link', { name, exact: true });
        await expect(link, `${platform} ${name}`).toHaveAttribute('href', href);
        await expect(link).toHaveAttribute('target', '_blank');
        await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      }
      for (const other of ['Deku Deals', 'PS Store', 'Steam']) {
        if (!(other in links)) {
          await expect(
            page.getByRole('link', { name: other, exact: true }),
          ).toHaveCount(0);
        }
      }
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

// covers UI-LAYOUT-01 (S15)
test('S15: em 390x844 o Detalhe e os diálogos são alcançáveis por Tab, fecham com Esc e não geram erro', async ({
  page,
  account,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const id = await addGame(account, {
    title: 'Jogo do Layout',
    backlog_status: 'NA_FILA',
    backlog_added_at: new Date().toISOString(),
    release_precision: 'quarter',
    release_date: '2027-04-01',
    locked_fields: ['release'],
  });
  const errors = collectErrors(page);
  await openDetail(page, account, id);
  const clean: Audit = { unnamed: [], unreached: [] };
  await expect(page.getByText('Jogo do Layout').first()).toBeVisible();

  await expectNoHorizontalScroll(page);
  expect(await auditControls(page, 'body')).toEqual(clean);

  for (const opener of ['Zerei', 'Mudar posse', 'Excluir jogo']) {
    const trigger = button(page, opener);
    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(dialog(page)).toBeVisible();
    await expectNoHorizontalScroll(page);
    expect(await auditControls(page, '[role=dialog]'), opener).toEqual(clean);
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await expect(trigger).toBeFocused();
  }

  await openEdit(page);
  await expectNoHorizontalScroll(page);
  expect(await auditControls(page, 'body')).toEqual(clean);
  await button(page, 'Cancelar').click();

  expect(errors).toEqual([]);
});
