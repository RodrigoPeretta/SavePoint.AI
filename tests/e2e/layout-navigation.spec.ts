import type { Page } from '@playwright/test';
import { expect, LONG_NAME, test } from '../support/layout-fixtures';
import {
  addGameControls,
  createGameFull,
  createGamePlain,
  DESKTOP,
  mainNav,
  openWithOrigin,
  PHONE,
  PHOTO_URL,
  resetFocusStart,
  routeCovers,
  routePhoto,
  sideNav,
  tabTo,
} from '../support/layout';
import { loginWithPassword } from '../support/login';

const TABS = [
  { name: 'Backlog', path: '/' },
  { name: 'Meus jogos', path: '/meus-jogos' },
  { name: 'De olho', path: '/de-olho' },
  { name: 'Zerados', path: '/zerados' },
] as const;

test.describe('navegação lateral (1280x800)', () => {
  test.use({ viewport: DESKTOP });

  // covers UI-SIDE-01 (S2, S3)
  test('UI-SIDE-01: a lateral tem os itens na ordem, cada aba abre a sua rota e só a aberta tem aria-current', async ({
    page,
    account,
  }) => {
    await loginWithPassword(page, account);

    await expect(sideNav(page).getByRole('link')).toHaveText([
      'Adicionar jogo',
      'Backlog',
      'Meus jogos',
      'De olho',
      'Zerados',
      'Configurações',
    ]);
    await expect(page.getByRole('link', { name: 'Painel' })).toHaveCount(0);
    await expect(mainNav(page)).toHaveCount(0);
    await expect(addGameControls(page)).toHaveCount(1);
    await expect(
      sideNav(page).getByRole('link', { name: 'Adicionar jogo' }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Configurações' })).toHaveCount(
      1,
    );

    for (const tab of [TABS[1], TABS[2], TABS[3], TABS[0]]) {
      await sideNav(page).getByRole('link', { name: tab.name }).click();
      await expect(page).toHaveURL(
        new RegExp(`${tab.path === '/' ? '/' : tab.path}$`),
      );
      await expect(
        page.getByRole('heading', { level: 1, name: tab.name }),
      ).toBeVisible();
      for (const other of TABS) {
        const link = sideNav(page).getByRole('link', { name: other.name });
        if (other.name === tab.name) {
          await expect(link).toHaveAttribute('aria-current', 'page');
        } else {
          await expect(link).not.toHaveAttribute('aria-current', 'page');
        }
      }
    }
  });

  // covers UI-SIDE-02 (S2, S3)
  test('UI-SIDE-02: a lateral aparece no Detalhe, em Configurações e em Adicionar jogo, com o item certo marcado', async ({
    page,
    account,
  }) => {
    const id = await createGamePlain(account);
    await loginWithPassword(page, account);
    await sideNav(page).getByRole('link', { name: 'Zerados' }).click();
    await expect(page).toHaveURL(/\/zerados$/);

    await openWithOrigin(page, `/jogos/${id}`, '/zerados');

    await expect(page.getByText('Jogo Simples').first()).toBeVisible();
    await expect(sideNav(page)).toBeVisible();
    await expect(
      sideNav(page).getByRole('link', { name: 'Zerados' }),
    ).toHaveAttribute('aria-current', 'true');
    await expect(
      sideNav(page).getByRole('link', { name: 'Backlog' }),
    ).not.toHaveAttribute('aria-current', /.+/);

    await sideNav(page).getByRole('link', { name: 'Configurações' }).click();
    await expect(page).toHaveURL(/\/configuracoes$/);
    await expect(sideNav(page)).toBeVisible();
    await expect(
      sideNav(page).getByRole('link', { name: 'Configurações' }),
    ).toHaveAttribute('aria-current', 'page');

    await sideNav(page).getByRole('link', { name: 'Adicionar jogo' }).click();
    await expect(page).toHaveURL(/\/adicionar$/);
    await expect(sideNav(page)).toBeVisible();
    await expect(
      sideNav(page).getByRole('link', { name: 'Adicionar jogo' }),
    ).toHaveAttribute('aria-current', 'page');

    await page.goto(`/jogos/${id}`);
    await expect(page.getByText('Jogo Simples').first()).toBeVisible();
    await expect(
      sideNav(page).getByRole('link', { name: 'Backlog' }),
    ).toHaveAttribute('aria-current', 'true');
  });

  // covers UI-SIDE-03 (S4)
  test('UI-SIDE-03: Adicionar jogo e Configurações pela lateral guardam a aba de origem e Voltar leva a ela', async ({
    page,
    account,
  }) => {
    await loginWithPassword(page, account);
    await sideNav(page).getByRole('link', { name: 'De olho' }).click();
    await expect(page).toHaveURL(/\/de-olho$/);

    await sideNav(page).getByRole('link', { name: 'Adicionar jogo' }).click();
    await expect(page).toHaveURL(/\/adicionar$/);
    await sideNav(page).getByRole('link', { name: 'Configurações' }).click();
    await expect(page).toHaveURL(/\/configuracoes$/);
    await page.getByRole('link', { name: 'Voltar' }).click();

    await expect(page).toHaveURL(/\/de-olho$/);
  });

  // covers UI-SIDE-04 (S7)
  test('UI-SIDE-04: com o conteúdo rolando, a lateral fica inteira no mesmo lugar', async ({
    page,
    account,
  }) => {
    await page.setViewportSize({ width: 1280, height: 420 });
    await routeCovers(page, 'red');
    const id = await createGameFull(account);
    await loginWithPassword(page, account);
    await page.goto(`/jogos/${id}`);
    await expect(page.getByRole('heading', { name: 'Zeradas' })).toBeVisible();
    const scrollable = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    );
    expect(
      scrollable,
      'a página precisa rolar para este teste valer',
    ).toBeGreaterThan(50);
    const before = await sideNav(page).boundingBox();

    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(50);
    const after = await sideNav(page).boundingBox();

    expect(before).not.toBeNull();
    expect(after).toEqual(before);
    await expect(
      sideNav(page).getByRole('link', { name: 'Configurações' }),
    ).toBeInViewport();
  });

  // covers UI-SIDE-05 (S7)
  test('UI-SIDE-05: em janela baixa, Configurações fica visível dentro da janela quando o foco chega a ele', async ({
    page,
    account,
  }) => {
    await page.setViewportSize({ width: 1280, height: 360 });
    await loginWithPassword(page, account);
    await resetFocusStart(page);
    const settings = sideNav(page).getByRole('link', { name: 'Configurações' });

    await tabTo(page, settings, 20);

    await expect(settings).toBeFocused();
    await expect(settings).toBeInViewport({ ratio: 1 });
  });
});

test.describe('conta na lateral (1280x800)', () => {
  test.use({ viewport: DESKTOP });

  // covers UI-ACCT-01 (S9, S10)
  test('UI-ACCT-01: mostra o nome e a foto da conta, e a foto é pedida sem o Referer', async ({
    page,
    googleAccount,
  }) => {
    const photo = await routePhoto(page, 200);
    await loginWithPassword(page, googleAccount);

    await expect(sideNav(page).getByText('Rodrigo Teste')).toBeVisible();
    const image = sideNav(page).locator(`img[src="${PHOTO_URL}"]`);
    await expect(image).toBeVisible();
    await expect
      .poll(() =>
        image.evaluate(
          (element) =>
            (element as HTMLImageElement).complete &&
            (element as HTMLImageElement).naturalWidth > 0,
        ),
      )
      .toBe(true);
    expect(photo.referers.length).toBeGreaterThan(0);
    expect(photo.referers.every((referer) => referer === undefined)).toBe(true);
  });

  // covers UI-ACCT-02 (S9, S10)
  test('UI-ACCT-02: a conta do seed mostra "Dev SavePoint" e a inicial "D"', async ({
    page,
  }) => {
    await loginWithPassword(page);

    await expect(sideNav(page).getByText('Dev SavePoint')).toBeVisible();
    await expect(sideNav(page).getByText('D', { exact: true })).toBeVisible();
    await expect(sideNav(page).locator(`img[src^="http"]`)).toHaveCount(0);
  });

  // covers UI-ACCT-03 (S10)
  test('UI-ACCT-03: foto que não carrega mostra a inicial "R", sem imagem quebrada', async ({
    page,
    googleAccount,
  }) => {
    await routePhoto(page, 403);
    await loginWithPassword(page, googleAccount);

    await expect(sideNav(page).getByText('R', { exact: true })).toBeVisible();
    await expect(sideNav(page).locator(`img[src="${PHOTO_URL}"]`)).toHaveCount(
      0,
    );
  });

  // covers UI-ACCT-04 (S9)
  test('UI-ACCT-04: nome longo é cortado com reticências, sem alargar a lateral, e o nome inteiro está no title', async ({
    page,
    longNameAccount,
  }) => {
    await routePhoto(page, 200);
    await loginWithPassword(page, longNameAccount);

    const name = sideNav(page).locator(`[title="${LONG_NAME}"]`);
    await expect(name).toBeVisible();
    const style = await name.evaluate((element) => ({
      overflow: getComputedStyle(element).textOverflow,
      cut: element.scrollWidth > element.clientWidth,
    }));
    expect(style).toEqual({ overflow: 'ellipsis', cut: true });
    const nav = await sideNav(page).boundingBox();
    const text = await name.boundingBox();
    expect(nav).not.toBeNull();
    expect(text).not.toBeNull();
    expect(nav?.width ?? 9999).toBeLessThanOrEqual(340);
    expect((text?.x ?? 0) + (text?.width ?? 0)).toBeLessThanOrEqual(
      (nav?.x ?? 0) + (nav?.width ?? 0) + 1,
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });
});

test.describe('celular (390x844)', () => {
  test.use({ viewport: PHONE });

  // covers UI-PHONE-01 (S5)
  test('UI-PHONE-01: as quatro abas têm navegação inferior, "+", engrenagem e o logotipo no cabeçalho, sem lateral', async ({
    page,
    account,
  }) => {
    await loginWithPassword(page, account);

    for (const tab of TABS) {
      await mainNav(page).getByRole('link', { name: tab.name }).click();
      await expect(
        page.getByRole('heading', { level: 1, name: tab.name }),
      ).toBeVisible();
      await expect(mainNav(page).getByRole('link')).toHaveText(
        TABS.map((item) => item.name),
      );
      await expect(addGameControls(page)).toHaveCount(1);
      await expect(addGameControls(page)).toBeVisible();
      await expect(
        page.getByRole('link', { name: 'Configurações' }),
      ).toBeVisible();
      await expect(sideNav(page)).toHaveCount(0);
      await expect(
        page.getByRole('link', { name: 'Pular para o conteúdo' }),
      ).toHaveCount(0);
      await expect(page.getByText('Pular para o conteúdo')).toBeHidden();

      const brand = page
        .getByText('SavePoint', { exact: true })
        .filter({ visible: true });
      await expect(brand).toBeVisible();
      await expect(
        page.locator('img[src$="icon.svg"]').filter({ visible: true }),
      ).toHaveCount(1);
      const brandBox = await brand.boundingBox();
      const titleBox = await page
        .getByRole('heading', { level: 1, name: tab.name })
        .boundingBox();
      expect(brandBox).not.toBeNull();
      expect(titleBox).not.toBeNull();
      expect(brandBox?.y ?? 0).toBeLessThan(titleBox?.y ?? 0);
    }
  });

  // covers UI-PHONE-02 (S5, S4)
  test('UI-PHONE-02: Adicionar jogo, Configurações e o Detalhe não têm barra nem lateral, e Voltar leva à aba de origem', async ({
    page,
    account,
  }) => {
    const id = await createGamePlain(account);
    await loginWithPassword(page, account);
    await mainNav(page).getByRole('link', { name: 'De olho' }).click();

    await addGameControls(page).click();
    await expect(page).toHaveURL(/\/adicionar$/);
    await expect(mainNav(page)).toHaveCount(0);
    await expect(addGameControls(page)).toHaveCount(0);
    await expect(sideNav(page)).toHaveCount(0);
    await page.getByRole('link', { name: 'Voltar' }).click();
    await expect(page).toHaveURL(/\/de-olho$/);

    await mainNav(page).getByRole('link', { name: 'Zerados' }).click();
    await page.getByRole('link', { name: 'Configurações' }).click();
    await expect(page).toHaveURL(/\/configuracoes$/);
    await expect(mainNav(page)).toHaveCount(0);
    await expect(sideNav(page)).toHaveCount(0);
    await page.getByRole('link', { name: 'Voltar' }).click();
    await expect(page).toHaveURL(/\/zerados$/);

    await openWithOrigin(page, `/jogos/${id}`, '/zerados');
    await expect(page.getByText('Jogo Simples').first()).toBeVisible();
    await expect(mainNav(page)).toHaveCount(0);
    await expect(addGameControls(page)).toHaveCount(0);
    await expect(sideNav(page)).toHaveCount(0);
    await page.getByRole('link', { name: 'Voltar' }).click();
    await expect(page).toHaveURL(/\/zerados$/);
  });
});

test.describe('corte de largura', () => {
  // covers UI-BREAK-01 (S1)
  test('UI-BREAK-01: em 1023 px o layout é de celular e em 1024 px, o de computador', async ({
    page,
    account,
  }) => {
    await page.setViewportSize({ width: 1023, height: 800 });
    await loginWithPassword(page, account);

    await expect(mainNav(page)).toBeVisible();
    await expect(addGameControls(page)).toHaveCount(1);
    await expect(sideNav(page)).toHaveCount(0);

    await page.setViewportSize({ width: 1024, height: 800 });

    await expect(sideNav(page)).toBeVisible();
    await expect(mainNav(page)).toHaveCount(0);
    await expect(addGameControls(page)).toHaveCount(1);
    await expect(
      sideNav(page).getByRole('link', { name: 'Adicionar jogo' }),
    ).toBeVisible();
  });

  // covers UI-BREAK-02 (S1)
  test('UI-BREAK-02: trocar o tamanho da janela não apaga o que foi digitado', async ({
    page,
    account,
  }) => {
    await page.setViewportSize(DESKTOP);
    await loginWithPassword(page, account);
    await page.goto('/adicionar');
    await page.getByRole('button', { name: 'Cadastrar sem IGDB' }).click();
    const title = page.getByLabel('Título', { exact: true });
    await title.fill('Jogo teste');
    await expect(title).toHaveValue('Jogo teste');

    await page.setViewportSize(PHONE);
    await expect(mainNav(page)).toHaveCount(0);
    await expect(title).toHaveValue('Jogo teste');

    await page.setViewportSize(DESKTOP);
    await expect(sideNav(page)).toBeVisible();
    await expect(title).toHaveValue('Jogo teste');
  });
});

test.describe('logotipo', () => {
  // covers UI-LOGO-01 (S12)
  for (const [label, size] of [
    ['celular', PHONE],
    ['computador', DESKTOP],
  ] as const) {
    test(`UI-LOGO-01: a entrada mostra o logotipo completo como título, inteiro na janela (${label})`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await page.goto('/entrar');

      const title = page.getByRole('heading', { level: 1, name: 'SavePoint' });
      await expect(title).toBeVisible();
      const image = title.locator('img');
      await expect(image).toHaveCount(1);
      await expect
        .poll(() =>
          image.evaluate(
            (element) =>
              (element as HTMLImageElement).complete &&
              (element as HTMLImageElement).naturalWidth > 0,
          ),
        )
        .toBe(true);
      const box = await image.boundingBox();
      expect(box).not.toBeNull();
      expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
      expect(box?.y ?? -1).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 9999)).toBeLessThanOrEqual(
        size.width,
      );
      expect((box?.y ?? 0) + (box?.height ?? 9999)).toBeLessThanOrEqual(
        size.height,
      );
      await expect(page.getByRole('img', { name: 'SavePoint' })).toHaveCount(0);
    });
  }

  // covers UI-LOGO-02 (S13)
  test('UI-LOGO-02: o logotipo simplificado aparece ao lado de "SavePoint" no cabeçalho (celular) e na lateral (computador), e a aba aponta para o mesmo desenho', async ({
    page,
    account,
  }) => {
    await page.setViewportSize(PHONE);
    await loginWithPassword(page, account);
    const brandImage = page
      .locator('img[src$="icon.svg"]')
      .filter({ visible: true });
    await expect(brandImage).toBeVisible();
    await expect(
      page.getByText('SavePoint', { exact: true }).filter({ visible: true }),
    ).toHaveCount(1);
    const favicon = await page
      .locator('link[rel="icon"][type="image/svg+xml"]')
      .getAttribute('href');
    expect(favicon).toBe('/icon.svg');

    await page.setViewportSize(DESKTOP);
    await expect(sideNav(page).locator('img[src$="icon.svg"]')).toBeVisible();
    await expect(
      sideNav(page).getByText('SavePoint', { exact: true }),
    ).toBeVisible();
  });
});

test.describe('ícones das abas', () => {
  // covers UI-ICON-01 (S6)
  for (const [label, size] of [
    ['celular', PHONE],
    ['computador', DESKTOP],
  ] as const) {
    test(`UI-ICON-01: cada aba tem ícone e o nome acessível é só o texto (${label})`, async ({
      page,
      account,
    }) => {
      await page.setViewportSize(size);
      await loginWithPassword(page, account);
      const nav = size === PHONE ? mainNav(page) : sideNav(page);
      const names: string[] = TABS.map((tab) => tab.name);
      if (size === DESKTOP) names.push('Configurações');

      for (const name of names) {
        const link = nav.getByRole('link', { name, exact: true });
        await expect(link).toHaveAccessibleName(name);
        const icon = link.locator('svg, img').first();
        await expect(icon, `ícone de ${name}`).toBeVisible();
        const hidden = await icon.evaluate(
          (element) => element.closest('[aria-hidden="true"]') !== null,
        );
        expect(hidden, `ícone de ${name} é decorativo`).toBe(true);
      }
    });
  }
});

test.describe('sem conexão', () => {
  // covers UI-OFF-01 (S8)
  for (const [label, size] of [
    ['celular', PHONE],
    ['computador', DESKTOP],
  ] as const) {
    test(`UI-OFF-01: o aviso aparece no topo sem cobrir o título nem a lateral, e some quando a conexão volta (${label})`, async ({
      page,
      context,
      account,
    }) => {
      await page.setViewportSize(size);
      await loginWithPassword(page, account);

      await context.setOffline(true);

      const alert = page.getByRole('alert');
      await expect(alert).toHaveText(
        'Sem conexão. O SavePoint precisa de internet para funcionar.',
      );
      const alertBox = await alert.boundingBox();
      expect(alertBox).not.toBeNull();
      expect(alertBox?.y ?? 999).toBeLessThanOrEqual(80);
      const covers = async (
        target: ReturnType<Page['locator']>,
      ): Promise<boolean> => {
        const box = await target.boundingBox();
        if (box === null || alertBox === null) return false;
        return !(
          box.x + box.width <= alertBox.x ||
          alertBox.x + alertBox.width <= box.x ||
          box.y + box.height <= alertBox.y ||
          alertBox.y + alertBox.height <= box.y
        );
      };
      expect(
        await covers(page.getByRole('heading', { level: 1, name: 'Backlog' })),
        'o aviso cobre o título',
      ).toBe(false);
      if (size === DESKTOP) {
        for (const link of await sideNav(page).getByRole('link').all()) {
          expect(await covers(link), 'o aviso cobre um item da lateral').toBe(
            false,
          );
        }
        const settings = sideNav(page).getByRole('link', {
          name: 'Configurações',
        });
        await expect(settings).toBeVisible();
        const reachable = await settings.evaluate((element) => {
          const box = element.getBoundingClientRect();
          const top = document.elementFromPoint(
            box.left + box.width / 2,
            box.top + box.height / 2,
          );
          return top !== null && element.contains(top);
        });
        expect(reachable).toBe(true);
      }

      await context.setOffline(false);

      await expect(alert).toHaveCount(0);
    });
  }
});
