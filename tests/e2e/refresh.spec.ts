import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../support/e2e-fixtures';
import type { FreshAccount } from '../support/fresh-account';
import {
  insertGame,
  readGames,
  readHistoryMarks,
  runnerDayOffset,
  runnerYear,
  updateGame,
} from '../support/games-db';
import { IGDB_COVER, routeCovers } from '../support/layout';
import { loginWithPassword } from '../support/login';
import {
  gameDataFailed,
  gameDataOk,
  igdbRow,
  routeGameData,
  switchRelease,
} from '../support/refresh-mocks';

/**
 * Conventions the screen has to honour (the developer follows them or
 * disputes them with the tester):
 * - the Detalhe has a button named exactly "Atualizar" (while running,
 *   "Atualizando…"); the messages are the texts of the contract, found by text;
 * - the badges "Adiado (n×)", "Lançado" and "Atualização parcial" are text;
 * - the timeline items are list items containing "registrado em"; an entry that
 *   counted as a delay also contains the word "adiado";
 * - the dialog "Foi adiado ou é correção?" is a `dialog` with the buttons
 *   "Foi adiado", "É correção" and "Voltar" (exact names);
 * - the date field of "Editar" is labelled "Data".
 * Dates are relative to the runner's year (`runnerYear`).
 */

const Y = runnerYear();
const FIXTURES = resolve(process.cwd(), 'tests/fixtures/games-search');
const NEW_COVER =
  'https://images.igdb.com/igdb/image/upload/t_cover_big/newcover.jpg';

function br(date: string): string {
  const [year, month, day] = date.split('-');
  return `${day ?? ''}/${month ?? ''}/${year ?? ''}`;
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

async function openDetail(
  page: Page,
  account: FreshAccount,
  id: string,
): Promise<void> {
  await loginWithPassword(page, account);
  await page.goto(`/jogos/${id}`);
}

async function mockSearch(page: Page): Promise<void> {
  await page.route('**/api/games-search*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: readFileSync(resolve(FIXTURES, 'zelda.json'), 'utf8'),
    }),
  );
  await routeCovers(page, 'red');
}

/** What `/api/game-data` answers for Z1 (the same data as the search fixture). */
function z1Data(): string {
  return gameDataOk({
    coverUrl:
      'https://images.igdb.com/igdb/image/upload/t_cover_big/z1cover.jpg',
    genres: ['adventure', 'rpg'],
    releases: switchRelease('2027-03-15', 'worldwide'),
  });
}

async function gameRow(
  account: FreshAccount,
  id: string,
): Promise<Record<string, unknown> | undefined> {
  return (await readGames(account)).find((row) => row.id === id);
}

test.describe('Atualizar um jogo', () => {
  // covers UI-REFRESH-01 (R14, R30, S3, S4, S10, S11)
  test('R14: adiamento para outro ano mostra o que mudou, o selo, a lista nova e a marca no histórico', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await insertGame(
      account,
      igdbRow(7001, {
        title: 'Hollow Song',
        ownership: 'DE_OLHO',
        watch_year: Y + 1,
        release_date: `${String(Y + 1)}-10-15`,
        cover_url: IGDB_COVER,
      }),
    );
    const mock = await routeGameData(page, {
      delayMs: 800,
      answer: () =>
        gameDataOk({
          coverUrl: IGDB_COVER,
          genres: ['adventure'],
          releases: switchRelease(`${String(Y + 2)}-02-10`, 'worldwide'),
        }),
    });
    await openDetail(page, account, id);
    await expect(
      page.getByText(`De olho · lista de ${String(Y + 1)}`),
    ).toBeVisible();

    await button(page, 'Atualizar').click();

    const busy = button(page, 'Atualizando…');
    await expect(busy).toBeVisible();
    await busy.click({ force: true });
    await expect(
      page.getByText(
        `Lançamento: 15/10/${String(Y + 1)} → 10/02/${String(Y + 2)} (adiado)`,
      ),
    ).toBeVisible();
    await expect(
      page.getByText(`Lista De olho: ${String(Y + 1)} → ${String(Y + 2)}`),
    ).toBeVisible();
    await expect(page.getByText('Adiado (1×)')).toBeVisible();
    await expect(
      page.getByText(`De olho · lista de ${String(Y + 2)}`),
    ).toBeVisible();
    await expect(page.getByText('Atualizado hoje')).toBeVisible();
    await expect(button(page, 'Atualizar')).toBeVisible();
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.igdbId).toBe(7001);
    await expect(timeline(page)).toHaveCount(2);
    await expect(timeline(page).nth(1)).toContainText(
      br(`${String(Y + 2)}-02-10`),
    );
    await expect(timeline(page).nth(1)).toContainText('adiado');
    await expect(timeline(page).first()).not.toContainText('adiado');
    const row = await gameRow(account, id);
    expect(row).toMatchObject({
      release_date: `${String(Y + 2)}-02-10`,
      release_origin: 'worldwide',
      watch_year: Y + 2,
      failed_sources: [],
    });
    expect(row?.refreshed_at).not.toBeNull();
    expect(await readHistoryMarks(account, id)).toEqual([
      { release_date: `${String(Y + 1)}-10-15`, counts_as_delay: true },
      { release_date: `${String(Y + 2)}-02-10`, counts_as_delay: true },
    ]);
  });

  // covers UI-REFRESH-10 (R28, S4, S10, S11)
  test('R28: adiamento com troca de região mostra "Adiado (1×)"; atualizar de novo com a mesma resposta não muda nada', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await insertGame(
      account,
      igdbRow(7010, {
        title: 'Troca de Região',
        release_date: `${String(Y + 1)}-03-15`,
        cover_url: IGDB_COVER,
      }),
    );
    const later = {
      precision: 'day',
      date: `${String(Y + 1)}-09-20`,
    } as const;
    const mock = await routeGameData(page, {
      answer: () =>
        gameDataOk({
          coverUrl: IGDB_COVER,
          genres: ['adventure'],
          releases: switchRelease(later.date, 'brazil'),
          releasesByOrigin: { switch: { brazil: later, worldwide: later } },
        }),
    });
    await openDetail(page, account, id);

    await button(page, 'Atualizar').click();

    await expect(
      page.getByText(
        `Lançamento: 15/03/${String(Y + 1)} → 20/09/${String(Y + 1)} (adiado)`,
      ),
    ).toBeVisible();
    await expect(page.getByText('Adiado (1×)')).toBeVisible();
    await expect(timeline(page).nth(1)).toContainText('adiado');

    await button(page, 'Atualizar').click();

    await expect(page.getByText('Nada mudou.')).toBeVisible();
    await expect(page.getByText('Adiado (1×)')).toBeVisible();
    await expect(timeline(page)).toHaveCount(2);
    expect(mock.calls).toHaveLength(2);
    expect(await gameRow(account, id)).toMatchObject({
      release_date: later.date,
      release_origin: 'brazil',
    });
    expect(await readHistoryMarks(account, id)).toEqual([
      { release_date: `${String(Y + 1)}-03-15`, counts_as_delay: true },
      { release_date: later.date, counts_as_delay: true },
    ]);
  });

  // covers UI-REFRESH-02 (R25, S4)
  test('R25: com lançamento, capa e categoria travados nada muda', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await insertGame(
      account,
      igdbRow(7002, {
        title: 'Tudo Travado',
        release_date: `${String(Y + 1)}-10-15`,
        cover_url: IGDB_COVER,
        category_genre: 'adventure',
        locked_fields: ['release', 'cover', 'category'],
      }),
    );
    await routeGameData(page, {
      answer: () =>
        gameDataOk({
          coverUrl: NEW_COVER,
          genres: ['rpg'],
          releases: switchRelease(`${String(Y + 2)}-02-10`),
        }),
    });
    await openDetail(page, account, id);

    await button(page, 'Atualizar').click();

    await expect(page.getByText('Nada mudou.')).toBeVisible();
    await expect(page.getByText('Atualizado hoje')).toBeVisible();
    await expect(
      page.getByText(br(`${String(Y + 1)}-10-15`)).first(),
    ).toBeVisible();
    for (const field of ['Lançamento', 'Capa', 'Categoria']) {
      await expect(button(page, `Destravar ${field}`)).toBeVisible();
    }
    await expect(page.getByText(/Adiado/)).toHaveCount(0);
    expect(await gameRow(account, id)).toMatchObject({
      release_date: `${String(Y + 1)}-10-15`,
      cover_url: IGDB_COVER,
      category_genre: 'adventure',
      locked_fields: ['release', 'cover', 'category'],
    });
  });

  // covers UI-REFRESH-03 (S5)
  test('S5: IGDB fora do ar deixa o jogo como estava com "Atualização parcial"; a próxima que der certo tira a marca', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await insertGame(
      account,
      igdbRow(7003, {
        title: 'Fonte Caída',
        release_date: `${String(Y + 1)}-10-15`,
        cover_url: IGDB_COVER,
      }),
    );
    let down = true;
    await routeGameData(page, {
      answer: () =>
        down
          ? gameDataFailed('source-down')
          : gameDataOk({
              coverUrl: IGDB_COVER,
              genres: ['adventure'],
              releases: switchRelease(`${String(Y + 1)}-10-15`),
            }),
    });
    await openDetail(page, account, id);

    await button(page, 'Atualizar').click();

    const check = async (): Promise<void> => {
      await expect(page.getByText('Atualização parcial')).toBeVisible();
      await expect(
        page.getByText(br(`${String(Y + 1)}-10-15`)).first(),
      ).toBeVisible();
    };
    await expect(
      page.getByText(
        'O IGDB não respondeu. Data, capa e categoria ficaram como estavam.',
      ),
    ).toBeVisible();
    await check();
    await page.reload();
    await check();
    expect(await gameRow(account, id)).toMatchObject({
      failed_sources: ['igdb'],
      release_date: `${String(Y + 1)}-10-15`,
      refreshed_at: null,
    });

    down = false;
    await button(page, 'Atualizar').click();

    await expect(page.getByText('Atualizado hoje')).toBeVisible();
    await expect(page.getByText('Atualização parcial')).toHaveCount(0);
    expect(await gameRow(account, id)).toMatchObject({ failed_sources: [] });
  });

  // covers UI-REFRESH-05 (R31, S8)
  test('R31: jogo novo se atualiza sozinho e a categoria trocada ao adicionar continua, com cadeado', async ({
    page,
    account,
  }) => {
    await mockSearch(page);
    const mock = await routeGameData(page, { answer: () => z1Data() });
    await loginWithPassword(page, account);
    await page.goto('/adicionar');
    await page.getByLabel('Buscar jogo').fill('zelda');
    await page.getByRole('button', { name: /Z1/ }).click();
    await page
      .getByRole('radiogroup', { name: 'Destino' })
      .getByRole('radio', { name: 'De olho', exact: true })
      .check();
    await page
      .getByLabel('Categoria', { exact: true })
      .selectOption({ label: 'RPG' });

    await button(page, 'Salvar').click();

    await expect(page).toHaveURL(/\/jogos\/[0-9a-f-]{36}$/);
    await expect(page.getByText('Atualizado hoje')).toBeVisible();
    expect(mock.calls.map((call) => call.igdbId)).toEqual([101]);
    await expect(page.getByText(/Adiado/)).toHaveCount(0);
    await expect(timeline(page)).toHaveCount(1);
    await expect(page.getByText('RPG', { exact: true })).toBeVisible();
    await expect(button(page, 'Destravar Categoria')).toBeVisible();
    const [row] = await readGames(account);
    expect(row).toMatchObject({
      igdb_id: 101,
      category_genre: 'rpg',
      locked_fields: ['category'],
    });
  });

  // covers UI-REFRESH-06 (R18, S8)
  test('S8: jogo recém-ligado ao IGDB se atualiza sozinho', async ({
    page,
    account,
  }) => {
    await mockSearch(page);
    const id = await insertGame(account, {
      title: 'Meu Zelda',
      platform: 'switch',
      category_genre: 'adventure',
    });
    const mock = await routeGameData(page, { answer: () => z1Data() });
    await openDetail(page, account, id);
    await expect(page.getByText('Nunca atualizado')).toBeVisible();

    await button(page, 'Ligar ao IGDB').click();
    await dialog(page).getByRole('button', { name: /Z1/ }).click();
    await button(dialog(page), 'Ligar').click();

    await expect(page.getByText('Atualizado hoje')).toBeVisible();
    expect(mock.calls.map((call) => call.igdbId)).toEqual([101]);
  });

  // covers UI-REFRESH-07 (S9)
  test('S9: a edição feita durante a atualização vence; os campos sem cadeado são atualizados', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await insertGame(
      account,
      igdbRow(7007, {
        title: 'Corrida',
        release_date: `${String(Y + 1)}-10-15`,
        cover_url: IGDB_COVER,
        category_genre: 'adventure',
      }),
    );
    const mock = await routeGameData(page, {
      answer: () =>
        gameDataOk({
          coverUrl: NEW_COVER,
          genres: ['rpg'],
          releases: switchRelease(`${String(Y + 1)}-12-01`),
        }),
    });
    await openDetail(page, account, id);
    mock.hold();

    await button(page, 'Atualizar').click();
    await expect.poll(() => mock.calls.length).toBe(1);
    await updateGame(account, id, {
      release_precision: 'day',
      release_date: `${String(Y + 1)}-11-20`,
      locked_fields: ['release'],
    });
    mock.release();

    await expect(page.getByText('Atualizado hoje')).toBeVisible();
    await expect(
      page.getByText(br(`${String(Y + 1)}-11-20`)).first(),
    ).toBeVisible();
    expect(await gameRow(account, id)).toMatchObject({
      release_date: `${String(Y + 1)}-11-20`,
      locked_fields: ['release'],
      cover_url: NEW_COVER,
      category_genre: 'rpg',
    });
  });

  // covers UI-REFRESH-08 (R15, S7, S10, R32)
  test('R15: jogo lançado com dois adiamentos mostra "Lançado"; jogo sem IGDB não tem o botão', async ({
    page,
    account,
  }) => {
    const released = await insertGame(
      account,
      igdbRow(7008, {
        title: 'Já Saiu',
        release_date: runnerDayOffset(60),
        refreshed_at: new Date().toISOString(),
      }),
    );
    await updateGame(account, released, {
      release_precision: 'day',
      release_date: runnerDayOffset(90),
    });
    await updateGame(account, released, {
      release_precision: 'day',
      release_date: runnerDayOffset(120),
    });
    await updateGame(account, released, {
      release_precision: 'day',
      release_date: runnerDayOffset(-1),
    });
    const plain = await insertGame(account, {
      title: 'Sem Fonte',
      category_genre: 'adventure',
    });
    await loginWithPassword(page, account);

    await page.goto(`/jogos/${released}`);
    await expect(page.getByText('Lançado', { exact: true })).toBeVisible();
    await expect(page.getByText(/Adiado/)).toHaveCount(0);
    await expect(button(page, 'Atualizar')).toBeVisible();

    await page.goto(`/jogos/${plain}`);
    await expect(page.getByText('Ligue ao IGDB para atualizar.')).toBeVisible();
    await expect(button(page, 'Atualizar')).toHaveCount(0);
  });

  // covers SVC-AGE-01 (S7)
  test('S7: o Detalhe mostra a idade da atualização em dias do calendário', async ({
    page,
    account,
  }) => {
    const at = (daysAgo: number): string => {
      const date = new Date();
      date.setDate(date.getDate() - daysAgo);
      date.setHours(12, 0, 0, 0);
      return date.toISOString();
    };
    const never = await insertGame(account, igdbRow(7101, { title: 'Nunca' }));
    const one = await insertGame(
      account,
      igdbRow(7102, { title: 'Ontem', refreshed_at: at(1) }),
    );
    const twelve = await insertGame(
      account,
      igdbRow(7103, { title: 'Doze', refreshed_at: at(12) }),
    );
    await loginWithPassword(page, account);

    for (const [id, text] of [
      [never, 'Nunca atualizado'],
      [one, 'Atualizado há 1 dia'],
      [twelve, 'Atualizado há 12 dias'],
    ] as const) {
      await page.goto(`/jogos/${id}`);
      await expect(page.getByText(text, { exact: true })).toBeVisible();
    }
  });

  // covers UI-REFRESH-09 (S6)
  test('S6: sem resposta da /api mostra o erro, o botão volta e o jogo não ganha "Atualização parcial"', async ({
    page,
    account,
  }) => {
    const id = await insertGame(account, igdbRow(7009, { title: 'Sem Rede' }));
    await routeGameData(page, { answer: () => null });
    await openDetail(page, account, id);

    await button(page, 'Atualizar').click();

    await expect(
      page.getByText('Não foi possível atualizar. Tente de novo.'),
    ).toBeVisible();
    await expect(button(page, 'Atualizar')).toBeVisible();
    await expect(page.getByText('Atualização parcial')).toHaveCount(0);
    expect(await gameRow(account, id)).toMatchObject({ failed_sources: [] });
  });
});

test.describe('Data mudada à mão', () => {
  /** Shared given: a De olho game on the list of Y+1, dated 15/10/Y+1, with "Editar" open. */
  async function openEdit(page: Page, account: FreshAccount): Promise<string> {
    const id = await insertGame(account, {
      title: 'Jogo Mão',
      platform: 'switch',
      ownership: 'DE_OLHO',
      watch_year: Y + 1,
      release_precision: 'day',
      release_date: `${String(Y + 1)}-10-15`,
      category_genre: 'adventure',
    });
    await openDetail(page, account, id);
    await button(page, 'Editar').click();
    await expect(page.getByLabel('Título', { exact: true })).toBeVisible();
    return id;
  }

  // covers UI-FIX-01 (R29, R30)
  test('R29: "Foi adiado" grava a data, conta o adiamento, move a lista e trava o lançamento', async ({
    page,
    account,
  }) => {
    const id = await openEdit(page, account);
    await page
      .getByLabel('Data', { exact: true })
      .fill(`${String(Y + 2)}-02-10`);

    await button(page, 'Salvar').click();

    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page)).toContainText('Foi adiado ou é correção?');
    expect(await gameRow(account, id)).toMatchObject({
      release_date: `${String(Y + 1)}-10-15`,
    });

    await button(dialog(page), 'Foi adiado').click();

    await expect(page.getByText('Adiado (1×)')).toBeVisible();
    await expect(
      page.getByText(`De olho · lista de ${String(Y + 2)}`),
    ).toBeVisible();
    await expect(button(page, 'Destravar Lançamento')).toBeVisible();
    expect(await gameRow(account, id)).toMatchObject({
      release_date: `${String(Y + 2)}-02-10`,
      watch_year: Y + 2,
      locked_fields: ['release'],
    });
  });

  // covers UI-FIX-02 (R29, S11)
  test('R29: "É correção" grava a data no histórico sem a marca "adiado" e sem selo', async ({
    page,
    account,
  }) => {
    const id = await openEdit(page, account);
    await page
      .getByLabel('Data', { exact: true })
      .fill(`${String(Y + 1)}-11-20`);

    await button(page, 'Salvar').click();
    await button(dialog(page), 'É correção').click();

    await expect(timeline(page)).toHaveCount(2);
    await expect(timeline(page).nth(1)).toContainText(
      br(`${String(Y + 1)}-11-20`),
    );
    await expect(timeline(page).nth(1)).not.toContainText('adiado');
    await expect(page.getByText(/Adiado/)).toHaveCount(0);
    expect(await readHistoryMarks(account, id)).toEqual([
      { release_date: `${String(Y + 1)}-10-15`, counts_as_delay: true },
      { release_date: `${String(Y + 1)}-11-20`, counts_as_delay: false },
    ]);
  });

  // covers UI-FIX-03 (S12)
  test('S12: "Voltar" mantém o formulário como estava e não grava nada', async ({
    page,
    account,
  }) => {
    const id = await openEdit(page, account);
    await page
      .getByLabel('Data', { exact: true })
      .fill(`${String(Y + 1)}-11-20`);
    await page.getByLabel('Título', { exact: true }).fill('Título novo');

    await button(page, 'Salvar').click();
    await button(dialog(page), 'Voltar').click();

    await expect(dialog(page)).toHaveCount(0);
    await expect(page.getByLabel('Título', { exact: true })).toHaveValue(
      'Título novo',
    );
    await expect(page.getByLabel('Data', { exact: true })).toHaveValue(
      `${String(Y + 1)}-11-20`,
    );
    expect(await gameRow(account, id)).toMatchObject({
      title: 'Jogo Mão',
      release_date: `${String(Y + 1)}-10-15`,
    });
    expect(await readHistoryMarks(account, id)).toHaveLength(1);
  });
});
