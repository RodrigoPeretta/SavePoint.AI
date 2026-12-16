import type { Page } from '@playwright/test';
import { expect, test } from '../support/e2e-fixtures';
import {
  clippedHorizontally,
  createGameFull,
  createGamePlain,
  DESKTOP,
  expectNoHorizontalScroll,
  PHONE,
  routeSearch,
} from '../support/layout';
import { collectErrors, loginWithPassword } from '../support/login';

async function expectFits(page: Page, screen: string): Promise<void> {
  await expectNoHorizontalScroll(page);
  expect(await clippedHorizontally(page), `cortado em ${screen}`).toEqual([]);
}

// covers UI-FIT-01 (S28)
for (const [label, size] of [
  ['celular 390x844', PHONE],
  ['computador 1280x800', DESKTOP],
] as const) {
  test(`UI-FIT-01: todas as telas cabem sem rolagem lateral, sem corte e sem erro no console (${label})`, async ({
    page,
    account,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    await routeSearch(page);
    const full = await createGameFull(account);
    const plain = await createGamePlain(account);
    const errors = collectErrors(page);

    await page.goto('/entrar');
    await expect(
      page.getByRole('heading', { level: 1, name: 'SavePoint' }),
    ).toBeVisible();
    await expectFits(page, 'entrada');

    await loginWithPassword(page, account);
    for (const [path, title] of [
      ['/', 'Backlog'],
      ['/meus-jogos', 'Meus jogos'],
      ['/de-olho', 'De olho'],
      ['/zerados', 'Zerados'],
      ['/configuracoes', 'Configurações'],
    ] as const) {
      await page.goto(path);
      await expect(
        page.getByRole('heading', { level: 1, name: title }),
      ).toBeVisible();
      await expectFits(page, title);
    }

    await page.goto('/adicionar');
    await page.getByLabel('Buscar jogo').fill('zelda');
    await expect(page.getByRole('button', { name: /Z1/ })).toBeVisible();
    await expectFits(page, 'Adicionar jogo: resultados');
    await page.getByRole('button', { name: /Z1/ }).click();
    await expect(page.getByLabel('Plataforma', { exact: true })).toBeVisible();
    await expectFits(page, 'Adicionar jogo: formulário');
    await page.goto('/adicionar');
    await page.getByRole('button', { name: 'Cadastrar sem IGDB' }).click();
    await expect(page.getByLabel('Título', { exact: true })).toBeVisible();
    await expectFits(page, 'Adicionar jogo: sem IGDB');

    for (const [id, name] of [
      [full, 'Detalhe de GAME_FULL'],
      [plain, 'Detalhe de GAME_PLAIN'],
    ] as const) {
      await page.goto(`/jogos/${id}`);
      await expect(
        page.getByRole('button', { name: 'Editar', exact: true }),
      ).toBeVisible();
      await expectFits(page, name);
      await page.getByRole('button', { name: 'Editar', exact: true }).click();
      await expect(page.getByLabel('Título', { exact: true })).toBeVisible();
      await expectFits(page, `${name} (Editar)`);
    }

    expect(errors).toEqual([]);
  });
}

// covers UI-FIT-02 (S28)
for (const [label, size] of [
  ['celular', PHONE],
  ['computador', DESKTOP],
] as const) {
  test(`UI-FIT-02: os diálogos do Detalhe cabem na janela e nada fica por cima deles (${label})`, async ({
    page,
    account,
  }) => {
    await page.setViewportSize(size);
    await routeSearch(page);
    const id = await createGameFull(account);
    await loginWithPassword(page, account);
    await page.goto(`/jogos/${id}`);
    await expect(
      page.getByRole('button', { name: 'Mudar posse', exact: true }),
    ).toBeVisible();

    for (const opener of [
      'Mudar posse',
      'Zerei',
      'Abandonei',
      'Excluir jogo',
    ]) {
      await page.getByRole('button', { name: opener, exact: true }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog, opener).toBeVisible();

      const fit = await dialog.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        const inside =
          box.left >= 0 &&
          box.right <= window.innerWidth &&
          box.top >= 0 &&
          box.bottom <= window.innerHeight;
        const scrolls =
          element.scrollHeight > element.clientHeight &&
          (style.overflowY === 'auto' || style.overflowY === 'scroll');
        const probes = [
          [box.left + box.width / 2, box.top + box.height / 2],
          [box.left + 8, box.top + 8],
          [box.right - 8, box.top + 8],
        ] as const;
        const covered = probes.some(([x, y]) => {
          const top = document.elementFromPoint(x, y);
          return top === null || !element.contains(top);
        });
        return { inside, scrolls, covered };
      });
      expect(fit.inside || fit.scrolls, `${opener}: cabe na janela`).toBe(true);
      expect(fit.covered, `${opener}: algo por cima do diálogo`).toBe(false);
      await expectNoHorizontalScroll(page);

      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
    }
  });
}
