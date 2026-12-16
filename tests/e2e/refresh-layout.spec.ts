import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../support/e2e-fixtures';
import type { FreshAccount } from '../support/fresh-account';
import {
  insertGame,
  runnerDayOffset,
  runnerYear,
  updateGame,
} from '../support/games-db';
import {
  addGameControls,
  clippedHorizontally,
  DESKTOP,
  expectNoHorizontalScroll,
  IGDB_COVER,
  mainNav,
  PHONE,
  routeCovers,
  sideNav,
} from '../support/layout';
import { collectErrors, loginWithPassword } from '../support/login';
import {
  gameDataFailed,
  gameDataOk,
  igdbRow,
  navigateInApp,
  routeGameData,
  switchRelease,
} from '../support/refresh-mocks';

/**
 * UI-LAYOUT-01 of F05: the bar of the Atualizar tudo, its summary and list,
 * the Detalhe with badges and the date dialog, at 390x844 and 1280x800.
 * Conventions: see `refresh.spec.ts` and `refresh-all.spec.ts`. The bar is
 * announced through an element with role `status` or `alert`.
 */

const Y = runnerYear();

function button(page: Page | Locator, name: string): Locator {
  return page.getByRole('button', { name, exact: true });
}

async function expectFits(page: Page, screen: string): Promise<void> {
  await expectNoHorizontalScroll(page);
  expect(await clippedHorizontally(page), `cortado em ${screen}`).toEqual([]);
}

/** Whether the two boxes overlap. */
async function overlaps(a: Locator, b: Locator): Promise<boolean> {
  const [boxA, boxB] = await Promise.all([a.boundingBox(), b.boundingBox()]);
  if (boxA === null || boxB === null) return false;
  return !(
    boxA.x + boxA.width <= boxB.x ||
    boxB.x + boxB.width <= boxA.x ||
    boxA.y + boxA.height <= boxB.y ||
    boxB.y + boxB.height <= boxA.y
  );
}

/** Presses Tab until the focused element has the accessible name, at most `max` times. */
async function tabTo(page: Page, name: string, max = 60): Promise<void> {
  for (let index = 0; index < max; index += 1) {
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(
      () =>
        document.activeElement?.getAttribute('aria-label') ??
        document.activeElement?.textContent.trim() ??
        '',
    );
    if (focused === name) return;
  }
  throw new Error(`Tab nunca chegou em "${name}"`);
}

async function focusKept(page: Page): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.tagName ?? 'BODY'))
    .not.toBe('BODY');
}

async function seed(account: FreshAccount): Promise<string> {
  for (let index = 1; index <= 3; index += 1) {
    await insertGame(
      account,
      igdbRow(9000 + index, {
        title: `Jogo ${String(index)}`,
        release_date: `${String(Y + 1)}-03-15`,
        cover_url: IGDB_COVER,
      }),
    );
  }
  const delayed = await insertGame(
    account,
    igdbRow(9010, {
      title: 'Jogo Adiado Duas Vezes Com Um Título Bem Comprido Para Testar',
      release_date: runnerDayOffset(60),
      failed_sources: ['igdb'],
      refreshed_at: new Date().toISOString(),
    }),
  );
  await updateGame(account, delayed, {
    release_precision: 'day',
    release_date: runnerDayOffset(90),
  });
  await updateGame(account, delayed, {
    release_precision: 'day',
    release_date: runnerDayOffset(120),
  });
  return delayed;
}

for (const [label, size] of [
  ['celular 390x844', PHONE],
  ['computador 1280x800', DESKTOP],
] as const) {
  // covers UI-LAYOUT-01 (S14, S21)
  test(`UI-LAYOUT-01: faixa, resumo, lista, selos e diálogo cabem, funcionam por teclado e são anunciados (${label})`, async ({
    page,
    account,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    await routeCovers(page, 'red');
    const delayed = await seed(account);
    await routeGameData(page, {
      delayMs: 700,
      answer: (igdbId) =>
        igdbId === 9002
          ? gameDataFailed('source-down')
          : gameDataOk({
              coverUrl: IGDB_COVER,
              genres: ['adventure'],
              releases: switchRelease(`${String(Y + 1)}-06-20`),
            }),
    });
    const errors = collectErrors(page);
    await loginWithPassword(page, account);
    const keyboard = size.width >= 1000;

    // The bar running.
    await page.goto('/configuracoes');
    await button(page, 'Atualizar todos os jogos').click();
    const bar = page
      .locator('[role="status"], [role="alert"]')
      .filter({ hasText: /Atualizando \d+ de 4/ });
    await expect(bar.first()).toBeVisible();
    await expectFits(page, 'faixa em curso');
    const nav = size.width >= 1000 ? sideNav(page) : mainNav(page);
    // Configurações has no navigation or "+": measure where they exist.
    await navigateInApp(page, '/');
    await expect(nav).toBeVisible();
    await expect(addGameControls(page).first()).toBeVisible();
    await expect(bar.first()).toBeVisible();
    await expectFits(page, 'faixa em curso na página inicial');
    expect(await overlaps(bar.first(), nav)).toBe(false);
    for (const control of await addGameControls(page).all()) {
      expect(await overlaps(bar.first(), control)).toBe(false);
    }

    // Cancel, summary and list.
    if (keyboard) {
      await tabTo(page, 'Cancelar');
      await page.keyboard.press('Enter');
    } else {
      await button(page, 'Cancelar').click();
    }
    await expect(page.getByText(/^Cancelado em/)).toBeVisible();
    await focusKept(page);
    await expectFits(page, 'resumo');
    if (keyboard) {
      await tabTo(page, 'Ver mudanças');
      await page.keyboard.press('Enter');
    } else {
      await button(page, 'Ver mudanças').click();
    }
    await expect(page.getByText('Jogo 1').first()).toBeVisible();
    await expectFits(page, 'lista de mudanças');
    await expect(
      page.locator('[role="status"], [role="alert"]').first(),
    ).toBeAttached();

    // Detail with badges, then the date dialog.
    await page.goto(`/jogos/${delayed}`);
    await expect(page.getByText('Adiado (2×)')).toBeVisible();
    await expect(page.getByText('Atualização parcial')).toBeVisible();
    await expectFits(page, 'detalhe com selos');
    await button(page, 'Editar').click();
    await page.getByLabel('Data', { exact: true }).fill(runnerDayOffset(200));
    await button(page, 'Salvar').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expectFits(page, 'diálogo da data');
    if (keyboard) {
      await expect
        .poll(() =>
          page.evaluate(
            () => document.activeElement?.closest('[role="dialog"]') !== null,
          ),
        )
        .toBe(true);
      await tabTo(page, 'Voltar');
      await page.keyboard.press('Enter');
    } else {
      await button(dialog, 'Voltar').click();
    }
    await expect(dialog).toHaveCount(0);

    expect(errors).toEqual([]);
  });
}
