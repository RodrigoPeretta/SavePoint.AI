import type { Page } from '@playwright/test';
import {
  LONG_COMMENT,
  LONG_TITLE,
  seedHistorico,
  seedLongCompletion,
} from '../support/completed-fixtures';
import { expect, test } from '../support/e2e-fixtures';
import { runnerYear } from '../support/games-db';
import {
  addGameControls,
  clippedHorizontally,
  DESKTOP,
  expectNoHorizontalScroll,
  mainNav,
  PHONE,
  routeCovers,
  tabTo,
} from '../support/layout';
import { collectErrors, loginWithPassword } from '../support/login';

const YEAR = runnerYear();
const PREVIOUS = YEAR - 1;

async function openCompleted(page: Page): Promise<void> {
  await routeCovers(page, 'red');
  await page.goto('/zerados');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Zerados' }),
  ).toBeVisible();
}

function monthTitles(page: Page): Promise<string[]> {
  return page
    .getByText(/^[A-Za-zçÇ]+\/\d{4}$/)
    .evaluateAll((elements) =>
      elements.map((element) => element.textContent.trim()),
    );
}

// covers UI-LIST-01 (S1, S4, S5, R33, R34)
test.describe('Zerados: lista do ano atual', () => {
  test('abre no ano atual com o total, a média e os cartões do mês, sem abandonados nem outros anos', async ({
    page,
    account,
  }) => {
    await seedHistorico(account);
    await loginWithPassword(page, account);

    await openCompleted(page);

    await expect(page.getByText(`3 zerados em ${String(YEAR)}`)).toBeVisible();
    await expect(page.getByText('média 9', { exact: true })).toBeVisible();
    await expect(page.getByText(/meta/i)).toHaveCount(0);
    expect(await monthTitles(page)).toEqual([`Janeiro/${String(YEAR)}`]);
    for (const title of ['Astro Bot', 'Hades II', 'Metroid Dread']) {
      await expect(page.getByText(title, { exact: true })).toBeVisible();
    }
    await expect(page.getByText('Nota: 8/10')).toBeVisible();
    await expect(page.getByText('Muito criativo')).toBeVisible();
    await expect(page.getByText(/^Nota:/)).toHaveCount(2);
    await expect(page.getByText('Jogo Largado')).toHaveCount(0);
    await expect(page.getByText('Celeste')).toHaveCount(0);
  });
});

// covers UI-FILTER-01, UI-FILTER-02 (S1, S2, S3, S5, R33, R34)
test.describe('Zerados: filtros', () => {
  test('"Todos os anos" mostra o histórico por mês e outro ano mostra só ele, com a média dele', async ({
    page,
    account,
  }) => {
    await seedHistorico(account);
    await loginWithPassword(page, account);
    await openCompleted(page);

    await page.getByRole('combobox').selectOption({ label: 'Todos os anos' });

    await expect(page.getByText('5 zerados', { exact: true })).toBeVisible();
    await expect
      .poll(() => monthTitles(page))
      .toEqual([
        `Janeiro/${String(YEAR)}`,
        `Setembro/${String(PREVIOUS)}`,
        `Março/${String(PREVIOUS)}`,
      ]);

    await page.getByRole('combobox').selectOption({ label: String(PREVIOUS) });

    await expect(
      page.getByText(`2 zerados em ${String(PREVIOUS)}`),
    ).toBeVisible();
    await expect(page.getByText('Celeste')).toHaveCount(2);
    await expect(page.getByText('média 6,5', { exact: true })).toBeVisible();
  });

  test('a plataforma restringe a lista, o total e a média', async ({
    page,
    account,
  }) => {
    await seedHistorico(account);
    await loginWithPassword(page, account);
    await openCompleted(page);

    await expect(page.getByRole('radio')).toHaveText([
      'Todas',
      'Switch',
      'PS5',
      'PC',
    ]);

    await page.getByRole('radio', { name: 'Switch', exact: true }).click();

    await expect(page.getByText(`1 zerado em ${String(YEAR)}`)).toBeVisible();
    await expect(page.getByText('Metroid Dread')).toBeVisible();
    await expect(page.getByText('Astro Bot')).toHaveCount(0);
    await expect(page.getByText(/média/)).toHaveCount(0);
  });
});

// covers UI-OPEN-01 (S6)
test.describe('Zerados: abrir e voltar', () => {
  test.use({ viewport: PHONE });

  test('o Detalhe abre e "Voltar" mantém os filtros; entrar pela navegação abre nos padrões', async ({
    page,
    account,
  }) => {
    await seedHistorico(account);
    await loginWithPassword(page, account);
    await openCompleted(page);
    await page.getByRole('combobox').selectOption({ label: String(PREVIOUS) });
    await page.getByRole('radio', { name: 'Switch', exact: true }).click();
    await expect(
      page.getByText(`2 zerados em ${String(PREVIOUS)}`),
    ).toBeVisible();

    await page.getByText('Celeste').first().click();

    await expect(page).toHaveURL(/\/jogos\//);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Celeste' }),
    ).toBeVisible();

    await page.getByRole('link', { name: 'Voltar' }).click();

    await expect(page).toHaveURL(/\/zerados/);
    await expect
      .poll(() =>
        page
          .getByRole('combobox')
          .evaluate((element: HTMLSelectElement) =>
            element.selectedOptions[0]?.textContent.trim(),
          ),
      )
      .toBe(String(PREVIOUS));
    await expect(
      page.getByText(`2 zerados em ${String(PREVIOUS)}`),
    ).toBeVisible();
    await expect(
      page.getByRole('radio', { name: 'Switch', exact: true }),
    ).toBeChecked();

    await mainNav(page).getByRole('link', { name: 'De olho' }).click();
    await expect(page).toHaveURL(/\/de-olho/);
    await mainNav(page).getByRole('link', { name: 'Zerados' }).click();

    await expect(page.getByText(`3 zerados em ${String(YEAR)}`)).toBeVisible();
    await expect(
      page.getByRole('radio', { name: 'Todas', exact: true }),
    ).toBeChecked();
  });
});

// covers UI-LAYOUT-01 (S9)
test.describe('Zerados: layout e teclado', () => {
  test('celular 390x844: sem rolagem lateral nem corte, e o último cartão fica acima da navegação e do "+"', async ({
    page,
    account,
  }) => {
    await page.setViewportSize(PHONE);
    const errors = collectErrors(page);
    await seedLongCompletion(account);
    await seedHistorico(account);
    await loginWithPassword(page, account);
    await openCompleted(page);
    await expect(page.getByText(`4 zerados em ${String(YEAR)}`)).toBeVisible();

    await expectNoHorizontalScroll(page);
    expect(await clippedHorizontally(page)).toEqual([]);

    const comment = page.getByText(LONG_COMMENT);
    await comment.scrollIntoViewIfNeeded();
    await expect(page.getByText(LONG_TITLE)).toBeVisible();
    const commentBox = await comment.boundingBox();
    const navBox = await mainNav(page).boundingBox();
    const plusBox = await addGameControls(page).first().boundingBox();
    expect(commentBox).not.toBeNull();
    expect(navBox).not.toBeNull();
    expect(plusBox).not.toBeNull();
    const bottom = (commentBox?.y ?? 0) + (commentBox?.height ?? 0);
    expect(bottom).toBeLessThanOrEqual((navBox?.y ?? 0) + 1);
    expect(bottom).toBeLessThanOrEqual((plusBox?.y ?? 0) + 1);
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test('computador 1280x800: sem rolagem lateral nem corte; ano, plataforma e cartão por teclado, com foco visível', async ({
    page,
    account,
  }) => {
    await page.setViewportSize(DESKTOP);
    const errors = collectErrors(page);
    await seedLongCompletion(account);
    await seedHistorico(account);
    await loginWithPassword(page, account);
    await openCompleted(page);
    await expect(page.getByText(`4 zerados em ${String(YEAR)}`)).toBeVisible();
    await expect(page.getByText(LONG_TITLE)).toBeVisible();
    await expect(page.getByText(LONG_COMMENT)).toBeVisible();

    await expectNoHorizontalScroll(page);
    expect(await clippedHorizontally(page)).toEqual([]);

    const year = page.getByRole('combobox');
    await tabTo(page, year);
    await page.keyboard.press('ArrowDown');
    await expect(
      page.getByText(`2 zerados em ${String(PREVIOUS)}`),
    ).toBeVisible();

    await tabTo(page, page.getByRole('radio', { name: 'Todas', exact: true }));
    await page.keyboard.press('ArrowRight');
    await expect(
      page.getByRole('radio', { name: 'Switch', exact: true }),
    ).toBeChecked();

    const card = page
      .getByRole('link', { name: /Celeste/ })
      .or(page.getByRole('button', { name: /Celeste/ }))
      .first();
    await tabTo(page, card);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/jogos\//);
    expect(errors).toEqual([]);
  });
});
