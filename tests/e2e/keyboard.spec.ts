import type { Page } from '@playwright/test';
import { expect, test } from '../support/e2e-fixtures';
import { readPreferences } from '../support/fresh-account';
import {
  createGameFull,
  DESKTOP,
  focusIsVisible,
  routeCovers,
  resetFocusStart,
  routeSearch,
  sideNav,
  tabTo,
  walkWithTab,
} from '../support/layout';
import { loginWithPassword } from '../support/login';

test.use({ viewport: DESKTOP });

async function insideMain(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const active = document.activeElement;
    return (
      active !== null &&
      active !== document.body &&
      document.querySelector('main')?.contains(active) === true
    );
  });
}

// covers UI-KEYS-01 (S27)
test.describe('Pular para o conteúdo', () => {
  test('UI-KEYS-01: o primeiro Tab mostra "Pular para o conteúdo" com foco e o Enter leva o foco ao conteúdo, não à lateral', async ({
    page,
    account,
  }) => {
    await loginWithPassword(page, account);
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Backlog' }),
    ).toBeVisible();

    await page.keyboard.press('Tab');

    const skip = page.getByText('Pular para o conteúdo', { exact: true });
    await expect(skip).toBeVisible();
    await expect(skip).toBeInViewport({ ratio: 1 });
    await expect(
      page.getByRole('link', { name: 'Pular para o conteúdo' }),
    ).toBeFocused();
    expect(await focusIsVisible(page)).toBeNull();

    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');

    const inSideNav = await page.evaluate(
      () =>
        document.activeElement?.closest(
          'nav[aria-label="Navegação lateral"]',
        ) !== null,
    );
    expect(inSideNav).toBe(false);
  });

  test('UI-KEYS-01: numa tela com controles no conteúdo (Configurações), o Tab depois do Enter vai ao primeiro controle do conteúdo', async ({
    page,
    account,
  }) => {
    await loginWithPassword(page, account);
    await page.goto('/configuracoes');
    await expect(page.getByRole('switch', { name: 'PS5' })).toBeVisible();

    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('link', { name: 'Pular para o conteúdo' }),
    ).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');

    expect(await insideMain(page)).toBe(true);
    expect(await focusIsVisible(page)).toBeNull();
  });
});

// covers UI-KEYS-02 (S25, S27)
test.describe('foco em toda tela', () => {
  async function expectWalk(
    page: Page,
    screen: string,
    options: { columns?: boolean; contentRequired?: boolean } = {},
  ): Promise<void> {
    const { columns = false, contentRequired = true } = options;
    const walk = await walkWithTab(page);
    expect(walk.problems, `foco em ${screen}`).toEqual([]);
    expect(
      walk.unreached.map(
        (i) => walk.info.find((item) => item.index === i)?.text,
      ),
      `controles que o Tab não alcança em ${screen}`,
    ).toEqual([]);
    expect(walk.order.length, `controles em ${screen}`).toBeGreaterThan(5);

    const sideFlags = walk.order.map(
      (i) => walk.info.find((item) => item.index === i)?.side ?? false,
    );
    const firstContent = sideFlags.indexOf(false);
    if (contentRequired) {
      expect(
        firstContent,
        `há controle no conteúdo em ${screen}`,
      ).toBeGreaterThan(-1);
    }
    if (firstContent !== -1) {
      expect(
        sideFlags.slice(firstContent).includes(true),
        `a lateral vem antes do conteúdo em ${screen}`,
      ).toBe(false);
    }

    if (columns) {
      const content = walk.order
        .map((i) => walk.info.find((item) => item.index === i))
        .filter((item) => item !== undefined && !item.side);
      const middle =
        (Math.min(...content.map((item) => item?.left ?? 0)) + DESKTOP.width) /
        2;
      const sequence = content.map((item) =>
        (item?.left ?? 0) < middle ? 0 : 1,
      );
      expect(sequence, `coluna esquerda antes da direita em ${screen}`).toEqual(
        sequence.toSorted((a, b) => a - b),
      );
    }
  }

  test('UI-KEYS-02: as quatro abas, Adicionar jogo e Configurações são percorridas inteiras por Tab, com foco visível e ordem da lateral ao conteúdo', async ({
    page,
    account,
  }) => {
    await routeSearch(page);
    await loginWithPassword(page, account);

    for (const [path, title] of [
      ['/', 'Backlog'],
      ['/meus-jogos', 'Meus jogos'],
      ['/de-olho', 'De olho'],
      ['/zerados', 'Zerados'],
      ['/configuracoes', 'Configurações'],
      ['/adicionar', 'Adicionar jogo'],
    ] as const) {
      await page.goto(path);
      await expect(
        page.getByRole('heading', { level: 1, name: title }),
      ).toBeVisible();
      await expectWalk(page, title, {
        contentRequired: path === '/configuracoes' || path === '/adicionar',
      });
    }

    await page.getByLabel('Buscar jogo').fill('zelda');
    await expect(page.getByRole('button', { name: /Z1/ })).toBeVisible();
    await expectWalk(page, 'Adicionar jogo com resultados');
  });

  test('UI-KEYS-02: o Detalhe é percorrido inteiro por Tab, da coluna esquerda à direita', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await createGameFull(account);
    await loginWithPassword(page, account);
    await page.goto(`/jogos/${id}`);
    await expect(page.getByRole('heading', { name: 'Zeradas' })).toBeVisible();

    await expectWalk(page, 'Detalhe', { columns: true });
  });
});

// covers E2E-KEYS-01 (S27)
test.describe('fluxos só com o teclado', () => {
  test('E2E-KEYS-01: do login ao status Zerado, sem mouse, com foco visível a cada passo', async ({
    page,
    account,
  }) => {
    await routeSearch(page);

    await page.goto('/entrar');
    await expect(page.getByLabel('E-mail')).toBeVisible();
    await tabTo(page, page.getByLabel('E-mail'));
    await page.keyboard.type(account.email);
    await tabTo(page, page.getByLabel('Senha'));
    await page.keyboard.type(account.password);
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Backlog' }),
    ).toBeVisible();

    await tabTo(
      page,
      sideNav(page).getByRole('link', { name: 'Adicionar jogo' }),
    );
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/adicionar$/);

    await tabTo(page, page.getByLabel('Buscar jogo'));
    await page.keyboard.type('zelda');
    await expect(page.getByRole('button', { name: /Z1/ })).toBeVisible();
    await tabTo(page, page.getByRole('button', { name: /Z1/ }));
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Plataforma', { exact: true })).toBeVisible();

    const group = page.getByRole('radiogroup', { name: 'Destino' });
    await tabTo(page, group.getByRole('radio').first());
    for (let step = 0; step < 4; step += 1) {
      if (
        await group
          .getByRole('radio', { name: 'Backlog', exact: true })
          .isChecked()
      ) {
        break;
      }
      await page.keyboard.press('ArrowDown');
    }
    await expect(
      group.getByRole('radio', { name: 'Backlog', exact: true }),
    ).toBeChecked();
    await tabTo(
      page,
      page.getByRole('button', { name: 'Salvar', exact: true }),
    );
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/jogos\/[0-9a-f-]{36}$/);
    await expect(
      page.getByRole('button', { name: 'Editar', exact: true }),
    ).toBeVisible();

    await tabTo(
      page,
      page.getByRole('button', { name: 'Editar', exact: true }),
    );
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Título', { exact: true })).toBeVisible();
    await tabTo(page, page.getByLabel('Título', { exact: true }));
    await page.keyboard.press('Control+A');
    await page.keyboard.type('Zelda Editado');
    await tabTo(
      page,
      page.getByRole('button', { name: 'Salvar', exact: true }),
    );
    await page.keyboard.press('Enter');
    await expect(page.getByText('Zelda Editado').first()).toBeVisible();

    await tabTo(page, page.getByRole('button', { name: 'Zerei', exact: true }));
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await tabTo(
      page,
      dialog.getByRole('button', { name: 'Salvar', exact: true }),
    );
    await page.keyboard.press('Enter');

    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByText('Zerado', { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText('Zelda Editado').first()).toBeVisible();
    await expect
      .poll(
        () => insideMain(page),
        'o foco volta ao conteúdo ao fechar o diálogo',
      )
      .toBe(true);
  });

  // covers E2E-KEYS-02 (S27)
  test('E2E-KEYS-02: em Configurações liga PS4 e Som e sai, só com o teclado', async ({
    page,
    account,
  }) => {
    await loginWithPassword(page, account);
    await resetFocusStart(page);

    await tabTo(
      page,
      sideNav(page).getByRole('link', { name: 'Configurações' }),
    );
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/configuracoes$/);
    await expect(page.getByRole('switch', { name: 'PS4' })).toBeEnabled();

    await tabTo(page, page.getByRole('switch', { name: 'PS4', exact: true }));
    await page.keyboard.press('Space');
    await expect(
      page.getByRole('switch', { name: 'PS4', exact: true }),
    ).toBeChecked();
    // F02 S13: the switches stay disabled while a save is in flight.
    await expect(
      page.getByRole('switch', { name: 'Som', exact: true }),
    ).toBeEnabled();
    await tabTo(page, page.getByRole('switch', { name: 'Som', exact: true }));
    await page.keyboard.press('Space');
    await expect(
      page.getByRole('switch', { name: 'Som', exact: true }),
    ).toBeChecked();

    await expect
      .poll(async () => {
        const stored = await readPreferences(account);
        return [stored?.my_platforms?.includes('ps4'), stored?.sound_enabled];
      })
      .toEqual([true, true]);

    await tabTo(page, page.getByRole('button', { name: 'Sair', exact: true }));
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/entrar$/);
  });
});
