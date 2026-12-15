import { expect, test, type Page } from '@playwright/test';
import {
  collectDataRequests,
  collectErrors,
  loginWithPassword,
} from '../support/login';
import { PHONE } from '../support/layout';

const TABS = [
  { name: 'Backlog', path: '/' },
  { name: 'Meus jogos', path: '/meus-jogos' },
  { name: 'De olho', path: '/de-olho' },
  { name: 'Zerados', path: '/zerados' },
] as const;

function addGame(page: Page): ReturnType<Page['getByRole']> {
  return page
    .getByRole('button', { name: 'Adicionar jogo' })
    .or(page.getByRole('link', { name: 'Adicionar jogo' }));
}

function mainNav(page: Page): ReturnType<Page['getByRole']> {
  return page.getByRole('navigation', { name: 'Navegação principal' });
}

// covers UI-NAV-01 (S1)
test.describe('navegação inferior', () => {
  // F17: the bottom navigation and the "+" are the phone layout (below 1024 px).
  test.use({ viewport: PHONE });

  test('a barra tem Backlog, Meus jogos, De olho e Zerados nessa ordem, sem Painel, e o "+" está visível', async ({
    page,
  }) => {
    await loginWithPassword(page);

    const links = mainNav(page).getByRole('link');
    await expect(links).toHaveText(TABS.map((tab) => tab.name));
    await expect(page.getByRole('link', { name: 'Painel' })).toHaveCount(0);
    await expect(
      mainNav(page).getByRole('link', { name: 'Backlog' }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(addGame(page)).toBeVisible();

    await page.goto('/painel');
    await expect(page).toHaveURL(/\/$/);
  });

  // covers UI-NAV-02 (S2)
  test('trocar de aba abre a rota e o título, e só a aba atual tem aria-current', async ({
    page,
  }) => {
    await loginWithPassword(page);

    for (const tab of [TABS[1], TABS[2], TABS[3], TABS[0]]) {
      await mainNav(page).getByRole('link', { name: tab.name }).click();
      await expect(page).toHaveURL(
        new RegExp(`${tab.path === '/' ? '/' : tab.path}$`),
      );
      await expect(
        page.getByRole('heading', { level: 1, name: tab.name }),
      ).toBeVisible();
      for (const other of TABS) {
        const link = mainNav(page).getByRole('link', { name: other.name });
        if (other.name === tab.name) {
          await expect(link).toHaveAttribute('aria-current', 'page');
        } else {
          await expect(link).not.toHaveAttribute('aria-current', 'page');
        }
      }
    }
  });

  // covers UI-NAV-03 (S3)
  test('o "+" abre Adicionar jogo, sem barra, e Voltar retorna à aba de origem', async ({
    page,
  }) => {
    await loginWithPassword(page);
    await mainNav(page).getByRole('link', { name: 'De olho' }).click();
    await expect(page).toHaveURL(/\/de-olho$/);

    await addGame(page).click();

    await expect(page).toHaveURL(/\/adicionar$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Adicionar jogo' }),
    ).toBeVisible();
    await expect(page.getByLabel('Buscar jogo')).toBeVisible();
    await expect(mainNav(page)).toHaveCount(0);
    await expect(addGame(page)).toHaveCount(0);

    await page.getByRole('link', { name: 'Voltar' }).click();
    await expect(page).toHaveURL(/\/de-olho$/);
  });

  // covers UI-NAV-04 (S4)
  test('a engrenagem abre Configurações, sem barra, e Voltar retorna à aba de origem', async ({
    page,
  }) => {
    await loginWithPassword(page);
    await mainNav(page).getByRole('link', { name: 'Zerados' }).click();
    await expect(page).toHaveURL(/\/zerados$/);

    await page.getByRole('link', { name: 'Configurações' }).click();

    await expect(page).toHaveURL(/\/configuracoes$/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Configurações' }),
    ).toBeVisible();
    await expect(mainNav(page)).toHaveCount(0);
    await expect(addGame(page)).toHaveCount(0);

    await page.getByRole('link', { name: 'Voltar' }).click();
    await expect(page).toHaveURL(/\/zerados$/);
  });
});

// covers UI-NAV-05 (S5): no session
test.describe('rotas novas sem sessão', () => {
  for (const path of ['/meus-jogos', '/de-olho', '/zerados', '/adicionar']) {
    test(`${path} leva à tela de entrada, sem consultar dados`, async ({
      page,
    }) => {
      const dataRequests = collectDataRequests(page);

      await page.goto(path);

      await expect(page).toHaveURL(/\/entrar$/);
      await expect(
        page.getByRole('button', { name: 'Entrar com Google' }),
      ).toBeVisible();
      expect(dataRequests).toEqual([]);
    });
  }
});

// covers UI-LAYOUT-02 (S24)
test.describe('layout no celular', () => {
  test('as seis telas da F02 a 390x844 não rolam na horizontal, o "+" não cobre a barra e não há erro no console', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = collectErrors(page);
    await loginWithPassword(page);

    for (const path of [
      '/',
      '/meus-jogos',
      '/de-olho',
      '/zerados',
      '/adicionar',
      '/configuracoes',
    ]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      const overflows = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(overflows, `rolagem horizontal em ${path}`).toBe(false);

      if (TABS.some((tab) => tab.path === path)) {
        const plus = await addGame(page).boundingBox();
        expect(plus).not.toBeNull();
        const links = await mainNav(page).getByRole('link').all();
        expect(links).toHaveLength(4);
        for (const link of links) {
          const box = await link.boundingBox();
          expect(box).not.toBeNull();
          if (plus === null || box === null) continue;
          const apart =
            plus.x + plus.width <= box.x ||
            box.x + box.width <= plus.x ||
            plus.y + plus.height <= box.y ||
            box.y + box.height <= plus.y;
          expect(apart, `"+" cobre um link da barra em ${path}`).toBe(true);
        }
      }
    }
    expect(errors).toEqual([]);
  });
});
