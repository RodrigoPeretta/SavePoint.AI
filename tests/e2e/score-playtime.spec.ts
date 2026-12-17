import type { Locator } from '@playwright/test';
import { expect, test } from '../support/e2e-fixtures';
import type { FreshAccount } from '../support/fresh-account';
import { insertGame, readGames } from '../support/games-db';
import { routeCovers } from '../support/layout';
import { loginWithPassword } from '../support/login';
import {
  SOURCE_DOWN,
  SOURCE_GONE,
  SOURCE_NONE,
  gameDataFailed,
  mockHltb,
  mockMetacritic,
  routeGameData,
} from '../support/refresh-mocks';
import {
  AUTO_VALUES,
  PAGE_HLTB,
  PAGE_MC,
  button,
  hadesData,
  hadesRow,
  openDetail,
  row,
} from '../support/score-playtime';

/**
 * F06 in the Detalhe: score and time on Atualizar, the failures by source and
 * the corrections in "Editar". Conventions: see `tests/support/score-playtime.ts`.
 * `/api/game-data` is answered by `page.route`; no site is reached.
 */

async function gameRow(
  account: FreshAccount,
  id: string,
): Promise<Record<string, unknown> | undefined> {
  return (await readGames(account)).find((item) => item.id === id);
}

/** Whether the button is turned off, by `disabled` or by `aria-disabled`. */
async function isOff(target: Locator): Promise<boolean> {
  return target.evaluate(
    (element) =>
      (element instanceof HTMLButtonElement && element.disabled) ||
      element.getAttribute('aria-disabled') === 'true',
  );
}

test.describe('Atualizar: nota e tempo', () => {
  // covers UI-REFRESH-01 (R35, R36, R37, S8, S12, S13)
  test('UI-REFRESH-01: nota e tempo chegam no Atualizar, ficam depois de recarregar e o pedido seguinte leva as identificações guardadas', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await insertGame(account, hadesRow(7001));
    const mock = await routeGameData(page, { answer: () => hadesData() });
    await openDetail(page, account, id);

    await button(page, 'Atualizar').click();

    await expect(page.getByText('Nota da crítica: 93')).toBeVisible();
    await expect(
      page.getByText('Tempo: 48,7 h (Main + Extra) · 23,6 h (Main)'),
    ).toBeVisible();
    const check = async (): Promise<void> => {
      await expect(row(page, 'Nota da crítica')).toContainText('93');
      await expect(row(page, 'Nota da crítica')).not.toContainText(
        'nota geral',
      );
      await expect(row(page, 'Tempo de jogo')).toContainText(
        'Main + Extra: 48,7 h',
      );
      await expect(row(page, 'Tempo de jogo')).toContainText('Main: 23,6 h');
      await expect(row(page, 'Tempo de jogo')).not.toContainText('Fonte: IGDB');
      await expect(
        page.getByRole('link', { name: 'Metacritic', exact: true }),
      ).toHaveAttribute('href', PAGE_MC);
      await expect(
        page.getByRole('link', { name: 'HowLongToBeat', exact: true }),
      ).toHaveAttribute('href', PAGE_HLTB);
    };
    await check();
    await page.reload();
    await check();
    expect(await gameRow(account, id)).toMatchObject(AUTO_VALUES);
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]).toMatchObject({ metacritic: null, hltb: null });

    await button(page, 'Editar').click();
    await page.getByLabel('Título', { exact: true }).fill('Hades (editado)');
    await button(page, 'Salvar').click();
    await expect(button(page, 'Atualizar')).toBeVisible();
    await button(page, 'Atualizar').click();

    await expect.poll(() => mock.calls.length).toBe(2);
    expect(mock.calls[1]).toMatchObject({ metacritic: 'hades', hltb: 62941 });
  });

  // covers UI-REFRESH-02 (R35, R36, S8, S12)
  test('UI-REFRESH-02: só a nota geral e o tempo do IGDB aparecem dizendo de onde vieram, sem "Atualização parcial"', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await insertGame(account, hadesRow(7002));
    await routeGameData(page, {
      answer: () =>
        hadesData({
          metacritic: mockMetacritic('hades', 82, {}),
          hltb: SOURCE_NONE,
          playtime: { status: 'ok', main: 20, mainExtra: 30.5 },
        }),
    });
    await openDetail(page, account, id);

    await button(page, 'Atualizar').click();

    await expect(row(page, 'Nota da crítica')).toContainText('82 (nota geral)');
    await expect(row(page, 'Tempo de jogo')).toContainText(
      'Main + Extra: 30,5 h',
    );
    await expect(row(page, 'Tempo de jogo')).toContainText('Main: 20 h');
    await expect(row(page, 'Tempo de jogo')).toContainText('Fonte: IGDB');
    await expect(
      page.getByText('Nota da crítica: 82 (nota geral)'),
    ).toBeVisible();
    await expect(
      page.getByText('Tempo: 30,5 h (Main + Extra) · 20 h (Main) (IGDB)'),
    ).toBeVisible();
    await expect(page.getByText('Atualização parcial')).toHaveCount(0);
    expect(await gameRow(account, id)).toMatchObject({
      critic_score: 82,
      critic_score_origin: 'overall',
      playtime_origin: 'igdb',
      playtime_main: 20,
      playtime_main_extra: 30.5,
      failed_sources: [],
    });
  });

  // covers UI-REFRESH-03 (S5, S6, S7, R36)
  test('UI-REFRESH-03: fontes fora do ar deixam a nota como estava, o tempo vem do IGDB, e a atualização seguinte tira a marca', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await insertGame(
      account,
      hadesRow(7003, {
        critic_score: 90,
        critic_score_origin: 'platform',
        metacritic_slug: 'hades',
        hltb_id: 62941,
      }),
    );
    let down = true;
    await routeGameData(page, {
      answer: () =>
        down
          ? hadesData({
              releases: {
                switch: {
                  precision: 'day',
                  date: '2027-09-09',
                  origin: 'worldwide',
                },
              },
              metacritic: SOURCE_DOWN,
              hltb: SOURCE_DOWN,
              playtime: { status: 'ok', main: 20, mainExtra: 30.5 },
            })
          : hadesData(),
    });
    await openDetail(page, account, id);

    await button(page, 'Atualizar').click();

    await expect(page.getByText('09/09/2027').first()).toBeVisible();
    await expect(row(page, 'Nota da crítica')).toContainText('90');
    await expect(row(page, 'Tempo de jogo')).toContainText('Fonte: IGDB');
    await expect(page.getByText('O Metacritic não respondeu.')).toBeVisible();
    await expect(
      page.getByText('O HowLongToBeat não respondeu.'),
    ).toBeVisible();
    await expect(page.getByText('Atualização parcial')).toBeVisible();
    const failed = (await gameRow(account, id))?.failed_sources as string[];
    expect(failed.toSorted()).toEqual(['hltb', 'metacritic']);

    down = false;
    await button(page, 'Atualizar').click();

    await expect(page.getByText('Atualização parcial')).toHaveCount(0);
    await expect(page.getByText('O Metacritic não respondeu.')).toHaveCount(0);
    await expect(page.getByText('O HowLongToBeat não respondeu.')).toHaveCount(
      0,
    );
    await expect(row(page, 'Tempo de jogo')).toContainText(
      'Main + Extra: 48,7 h',
    );
    await expect(row(page, 'Tempo de jogo')).not.toContainText('Fonte: IGDB');
    await expect(row(page, 'Nota da crítica')).toContainText('93');
    expect(await gameRow(account, id)).toMatchObject({
      failed_sources: [],
      playtime_origin: 'hltb',
    });
  });

  // covers UI-REFRESH-04 (S4, S7)
  test('UI-REFRESH-04: o que não existe mais é dito por fonte, e "Nada mudou." não aparece', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await insertGame(
      account,
      hadesRow(7004, { metacritic_slug: 'hades', hltb_id: 62941 }),
    );
    await routeGameData(page, {
      answer: () =>
        gameDataFailed('not-found', {
          metacritic: SOURCE_GONE,
          hltb: SOURCE_GONE,
        }),
    });
    await openDetail(page, account, id);

    await button(page, 'Atualizar').click();

    await expect(
      page.getByText('O IGDB não tem mais este jogo.'),
    ).toBeVisible();
    await expect(
      page.getByText(
        'A página do Metacritic não existe mais. Troque o link em Editar.',
      ),
    ).toBeVisible();
    await expect(
      page.getByText(
        'A página do HowLongToBeat não existe mais. Troque o link em Editar.',
      ),
    ).toBeVisible();
    await expect(page.getByText('Nada mudou.')).toHaveCount(0);
  });

  // covers UI-REFRESH-05 (R32, S12, S13)
  test('UI-REFRESH-05: jogo sem nota e sem tempo mostra a ausência e a orientação; sem IGDB, só a ausência', async ({
    page,
    account,
  }) => {
    const linked = await insertGame(account, hadesRow(7005));
    const plain = await insertGame(account, {
      title: 'Sem Fonte',
      category_genre: 'adventure',
    });
    await loginWithPassword(page, account);

    await page.goto(`/jogos/${linked}`);
    await expect(row(page, 'Nota da crítica')).toContainText('Sem nota');
    await expect(row(page, 'Tempo de jogo')).toContainText('Sem tempo');
    await expect(
      page.getByText('Se o jogo está no Metacritic, cole o link em Editar.'),
    ).toBeVisible();
    await expect(
      page.getByText('Se o jogo está no HowLongToBeat, cole o link em Editar.'),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Metacritic', exact: true }),
    ).toHaveAttribute('href', /metacritic\.com\/search\//);
    await expect(
      page.getByRole('link', { name: 'HowLongToBeat', exact: true }),
    ).toHaveAttribute('href', /howlongtobeat\.com\/\?q=/);

    await page.goto(`/jogos/${plain}`);
    await expect(row(page, 'Nota da crítica')).toContainText('Sem nota');
    await expect(row(page, 'Tempo de jogo')).toContainText('Sem tempo');
    await expect(page.getByText(/cole o link em Editar/)).toHaveCount(0);
  });

  // covers UI-REFRESH-06 (R32, F05 S6)
  test('UI-REFRESH-06: sem conexão, "Atualizar" e "Atualizar todos os jogos" ficam desligados e nenhum pedido sai', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await insertGame(account, hadesRow(7006));
    const mock = await routeGameData(page, { answer: () => hadesData() });
    await openDetail(page, account, id);
    await expect(button(page, 'Atualizar')).toBeVisible();

    await page.context().setOffline(true);

    await expect
      .poll(() => isOff(button(page, 'Atualizar').first()))
      .toBe(true);
    await button(page, 'Atualizar').click({ force: true });
    await page.context().setOffline(false);

    await page.goto('/configuracoes');
    const all = button(page, 'Atualizar todos os jogos');
    await expect(all).toBeVisible();
    await page.context().setOffline(true);
    await expect.poll(() => isOff(all.first())).toBe(true);
    await all.click({ force: true });
    await page.waitForTimeout(500);
    expect(mock.calls).toHaveLength(0);
    await page.context().setOffline(false);
  });
});

test.describe('Editar: nota, horas e links', () => {
  /** A game with automatic score and time, with "Editar" ready to open. */
  async function autoGame(
    account: FreshAccount,
    extra: Record<string, unknown> = {},
  ): Promise<string> {
    return insertGame(account, hadesRow(7010, { ...AUTO_VALUES, ...extra }));
  }

  // covers UI-EDIT-01 (R17, R25, S14)
  test('UI-EDIT-01: nota e horas à mão ganham cadeado, o Atualizar não as muda e, destravada a nota, o seguinte muda', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await autoGame(account);
    await routeGameData(page, {
      answer: () =>
        hadesData({
          metacritic: mockMetacritic('hades', 70, { switch: 70 }),
          hltb: mockHltb(62941, 10, 20),
        }),
    });
    await openDetail(page, account, id);

    await button(page, 'Editar').click();
    await page.getByLabel('Nota da crítica (0 a 100)').fill('88');
    await page.getByLabel('Main + Extra (horas)').fill('50,5');
    await button(page, 'Salvar').click();

    await expect(row(page, 'Nota da crítica')).toContainText('88');
    await expect(row(page, 'Tempo de jogo')).toContainText(
      'Main + Extra: 50,5 h',
    );
    await expect(button(page, 'Destravar Nota da crítica')).toBeVisible();
    await expect(button(page, 'Destravar Tempo de jogo')).toBeVisible();
    expect(await gameRow(account, id)).toMatchObject({
      critic_score: 88,
      critic_score_origin: null,
      playtime_main_extra: 50.5,
      playtime_origin: null,
    });

    await button(page, 'Atualizar').click();
    await expect(page.getByText('Atualizado hoje')).toBeVisible();
    await expect(row(page, 'Nota da crítica')).toContainText('88');
    await expect(row(page, 'Tempo de jogo')).toContainText(
      'Main + Extra: 50,5 h',
    );

    await button(page, 'Destravar Nota da crítica').click();
    await expect(button(page, 'Destravar Nota da crítica')).toHaveCount(0);
    await button(page, 'Atualizar').click();

    await expect(row(page, 'Nota da crítica')).toContainText('70');
    await expect(row(page, 'Tempo de jogo')).toContainText(
      'Main + Extra: 50,5 h',
    );
    await expect(button(page, 'Destravar Tempo de jogo')).toBeVisible();
    await expect(button(page, 'Destravar Nota da crítica')).toHaveCount(0);
  });

  // covers UI-EDIT-02 (R37, R38, S15)
  test('UI-EDIT-02: colar o link da página certa começa um Atualizar que leva as identificações coladas', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await insertGame(
      account,
      hadesRow(7011, {
        critic_score: 60,
        critic_score_origin: 'platform',
        metacritic_slug: 'errada',
        playtime_main: 5,
        playtime_origin: 'hltb',
        hltb_id: 1111,
      }),
    );
    const mock = await routeGameData(page, { answer: () => hadesData() });
    await openDetail(page, account, id);

    await button(page, 'Editar').click();
    await page.getByLabel('Link do Metacritic').fill(PAGE_MC);
    await page.getByLabel('Link do HowLongToBeat').fill(PAGE_HLTB);
    await button(page, 'Salvar').click();

    await expect(row(page, 'Nota da crítica')).toContainText('93');
    await expect(row(page, 'Tempo de jogo')).toContainText(
      'Main + Extra: 48,7 h',
    );
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]).toMatchObject({ metacritic: 'hades', hltb: 62941 });
    expect(await gameRow(account, id)).toMatchObject(AUTO_VALUES);
  });

  // covers UI-EDIT-02 (R38, S15)
  test('UI-EDIT-02: se esse Atualizar falha, o jogo fica "Sem nota" e "Sem tempo", com os links guardados', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await insertGame(
      account,
      hadesRow(7012, {
        critic_score: 60,
        critic_score_origin: 'platform',
        metacritic_slug: 'errada',
        playtime_main: 5,
        playtime_origin: 'hltb',
        hltb_id: 1111,
      }),
    );
    await routeGameData(page, { answer: () => gameDataFailed() });
    await openDetail(page, account, id);

    await button(page, 'Editar').click();
    await page.getByLabel('Link do Metacritic').fill(PAGE_MC);
    await page.getByLabel('Link do HowLongToBeat').fill(PAGE_HLTB);
    await button(page, 'Salvar').click();

    await expect(row(page, 'Nota da crítica')).toContainText('Sem nota');
    await expect(row(page, 'Tempo de jogo')).toContainText('Sem tempo');
    expect(await gameRow(account, id)).toMatchObject({
      critic_score: null,
      playtime_main: null,
      metacritic_slug: 'hades',
      hltb_id: 62941,
    });
  });

  // covers UI-EDIT-02 (R38, S15)
  test('UI-EDIT-02: trocar só a plataforma começa um Atualizar: a nota passa a ser a da plataforma nova e o tempo não muda', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await autoGame(account, { critic_score: 60 });
    const mock = await routeGameData(page, {
      answer: () =>
        hadesData({
          metacritic: mockMetacritic('hades', 93, { switch: 93, ps5: 77 }),
        }),
    });
    await openDetail(page, account, id);

    await button(page, 'Editar').click();
    await page
      .getByLabel('Plataforma', { exact: true })
      .selectOption({ label: 'PS5' });
    await button(page, 'Salvar').click();

    await expect(row(page, 'Nota da crítica')).toContainText('77');
    await expect(row(page, 'Tempo de jogo')).toContainText(
      'Main + Extra: 48,7 h',
    );
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]).toMatchObject({ metacritic: 'hades', hltb: 62941 });
    expect(await gameRow(account, id)).toMatchObject({
      platform: 'ps5',
      critic_score: 77,
      playtime_main: 23.6,
      playtime_main_extra: 48.7,
    });
  });

  // covers UI-EDIT-03 (R38, S14)
  test('UI-EDIT-03: cada campo recusado mostra a sua mensagem, nada é gravado e o digitado continua', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await autoGame(account);
    await openDetail(page, account, id);

    await button(page, 'Editar').click();
    await page.getByLabel('Nota da crítica (0 a 100)').fill('101');
    await page.getByLabel('Main + Extra (horas)').fill('0');
    await page.getByLabel('Main (horas)', { exact: true }).fill('0');
    await page.getByLabel('Link do Metacritic').fill('https://example.com/x');
    await page
      .getByLabel('Link do HowLongToBeat')
      .fill('https://example.com/y');
    await button(page, 'Salvar').click();

    await expect(
      page.getByText('Nota de 0 a 100, sem casas decimais.'),
    ).toBeVisible();
    await expect(
      page.getByText('Horas de 0,1 a 9999,9, com uma casa decimal.'),
    ).toHaveCount(2);
    await expect(
      page.getByText('Use o link da página do jogo no Metacritic.'),
    ).toBeVisible();
    await expect(
      page.getByText('Use o link da página do jogo no HowLongToBeat.'),
    ).toBeVisible();
    await expect(page.getByLabel('Nota da crítica (0 a 100)')).toHaveValue(
      '101',
    );
    await expect(page.getByLabel('Link do Metacritic')).toHaveValue(
      'https://example.com/x',
    );
    expect(await gameRow(account, id)).toMatchObject(AUTO_VALUES);
  });

  // covers UI-EDIT-04 (S11, S14)
  test('UI-EDIT-04: com o formulário aberto durante o Atualizar, salvar só o título deixa a nota e o tempo novos, sem cadeado', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await insertGame(account, hadesRow(7014));
    const mock = await routeGameData(page, { answer: () => hadesData() });
    await openDetail(page, account, id);
    mock.hold();

    await button(page, 'Atualizar').click();
    await expect.poll(() => mock.calls.length).toBe(1);
    await button(page, 'Editar').click();
    await expect(page.getByLabel('Título', { exact: true })).toBeVisible();
    mock.release();
    await expect
      .poll(async () => (await gameRow(account, id))?.critic_score)
      .toBe(93);
    await expect(page.getByLabel('Nota da crítica (0 a 100)')).toHaveValue(
      '93',
    );
    await page
      .getByLabel('Título', { exact: true })
      .fill('Hades (título novo)');
    await button(page, 'Salvar').click();

    await expect(row(page, 'Nota da crítica')).toContainText('93');
    await expect(row(page, 'Tempo de jogo')).toContainText(
      'Main + Extra: 48,7 h',
    );
    const saved = await gameRow(account, id);
    expect(saved).toMatchObject({
      title: 'Hades (título novo)',
      critic_score: 93,
      playtime_main: 23.6,
      playtime_main_extra: 48.7,
      locked_fields: [],
    });
  });
});
