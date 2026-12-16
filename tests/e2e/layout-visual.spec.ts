import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../support/e2e-fixtures';
import {
  clippedHorizontally,
  colorDistance,
  contrastRatio,
  cssToRgba,
  coverPng,
  createGameFull,
  createGamePlain,
  createGameUnknown,
  DESKTOP,
  expectNoHorizontalScroll,
  focusIsVisible,
  hideScrollbars,
  largestStep,
  luminance,
  mainNav,
  openWithOrigin,
  PHONE,
  pixelColumn,
  resetFocusStart,
  routeCovers,
  routeSearch,
  sideNav,
  tabTo,
  textAndBackground,
  themeBackground,
  topSample,
  worstContrastOverBackdrop,
  type Rgb,
} from '../support/layout';
import { collectErrors, loginWithPassword } from '../support/login';

const TAB_PATHS = [
  { name: 'Backlog', path: '/' },
  { name: 'Meus jogos', path: '/meus-jogos' },
  { name: 'De olho', path: '/de-olho' },
  { name: 'Zerados', path: '/zerados' },
] as const;

const NAMES = [
  'Switch',
  'Switch 2',
  'PS5',
  'PS4',
  'Xbox Series',
  'Xbox One',
  'PC',
  'Steam Deck',
  '3DS',
  'Celular',
] as const;

function spread([r, g, b]: Rgb): number {
  return Math.max(r, g, b) - Math.min(r, g, b);
}

/** The color a button is "painted" with: the more saturated of its text and its background. */
function accentOf(colors: { fg: Rgb; bg: Rgb }): Rgb {
  return spread(colors.bg) >= spread(colors.fg) ? colors.bg : colors.fg;
}

function isGreen([r, g, b]: Rgb): boolean {
  return g > r + 25 && g > b + 15;
}

function isRed([r, g, b]: Rgb): boolean {
  return r > g + 40 && r > b + 40;
}

function isNeutral(colors: { fg: Rgb; bg: Rgb }): boolean {
  return spread(colors.fg) < 40 && spread(colors.bg) < 40;
}

function button(page: Page | Locator, name: string): Locator {
  return page.getByRole('button', { name, exact: true });
}

/** The largest ancestor of `item` that holds exactly one control of its kind (its row or chip). */
function rowOf(item: Locator): Locator {
  return item.locator(
    'xpath=ancestor-or-self::*[count(.//*[@role="switch" or @role="radio" or (self::input and @type="radio")])=1][last()]',
  );
}

/** Background and text colors of each platform's badge (layout-visual/TD-03). */
const PLATFORM_COLORS: Record<(typeof NAMES)[number], string> = {
  Switch: '#d9222e',
  'Switch 2': '#a3123f',
  PS5: '#1f62d8',
  PS4: '#1c3f94',
  'Xbox Series': '#107c10',
  'Xbox One': '#4c6b12',
  PC: '#0b7a68',
  'Steam Deck': '#6b3fd0',
  '3DS': '#4d6584',
  Celular: '#a35200',
};

function hexToRgb(hex: string): Rgb {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

/** The badge (or chip) has the exact TD-03 background and white text. */
async function expectBadgeColors(
  badge: Locator,
  name: (typeof NAMES)[number],
): Promise<void> {
  const colors = await textAndBackground(badge);
  expect(
    colorDistance(colors.bg, hexToRgb(PLATFORM_COLORS[name])),
    `fundo de ${name}: ${colors.bg.join(',')}`,
  ).toBeLessThanOrEqual(1);
  expect(
    colorDistance(colors.fg, [255, 255, 255]),
    `texto de ${name}: ${colors.fg.join(',')}`,
  ).toBeLessThanOrEqual(1);
}

/**
 * What marks a chip apart: outline, shadow and border, as one string, and the
 * luminance of the first light-giving color among them.
 */
async function chipMarker(
  chip: Locator,
): Promise<{ signature: string; luminance: number }> {
  const raw = await chip.evaluate((element) => {
    const style = getComputedStyle(element);
    const outlined =
      style.outlineStyle !== 'none' &&
      Number.parseFloat(style.outlineWidth) > 0;
    const colorOf = (css: string): string | null =>
      /rgba?\([^)]*\)/.exec(css)?.[0] ?? null;
    const shadowColor = colorOf(style.boxShadow);
    return {
      signature: JSON.stringify([
        outlined
          ? [style.outlineStyle, style.outlineWidth, style.outlineColor]
          : null,
        style.boxShadow,
        style.borderTopWidth,
        style.borderTopColor,
      ]),
      color: outlined
        ? style.outlineColor
        : (shadowColor ?? style.borderTopColor),
    };
  });
  const [r, g, b] = await cssToRgba(chip.page(), raw.color);
  return { signature: raw.signature, luminance: luminance([r, g, b]) };
}

async function expectContrast(
  locator: Locator,
  minimum: number,
  label: string,
): Promise<void> {
  const colors = await textAndBackground(locator);
  expect(contrastRatio(colors.fg, colors.bg), label).toBeGreaterThanOrEqual(
    minimum,
  );
}

// covers UI-BTN-01 (S22, S23)
test.describe('cor dos botões', () => {
  test.use({ viewport: DESKTOP });

  test('UI-BTN-01: Zerei é verde, Abandonei é vermelho, Tirar do backlog é neutro, e o texto tem contraste de 4,5:1', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await createGameFull(account);
    await loginWithPassword(page, account);
    await page.goto(`/jogos/${id}`);
    await expect(button(page, 'Zerei')).toBeVisible();

    const done = await textAndBackground(button(page, 'Zerei'));
    const dropped = await textAndBackground(button(page, 'Abandonei'));
    const removed = await textAndBackground(button(page, 'Tirar do backlog'));

    expect(isGreen(accentOf(done)), `Zerei: ${JSON.stringify(done)}`).toBe(
      true,
    );
    expect(
      isRed(accentOf(dropped)),
      `Abandonei: ${JSON.stringify(dropped)}`,
    ).toBe(true);
    expect(
      isNeutral(removed),
      `Tirar do backlog: ${JSON.stringify(removed)}`,
    ).toBe(true);
    for (const [name, colors] of [
      ['Zerei', done],
      ['Abandonei', dropped],
    ] as const) {
      expect(
        contrastRatio(colors.fg, colors.bg),
        `contraste de ${name}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  // covers UI-BTN-02 (S22, S23)
  test('UI-BTN-02: Sair, Excluir jogo e a confirmação de excluir são vermelhos, com contraste de 4,5:1', async ({
    page,
    account,
  }) => {
    const id = await createGamePlain(account);
    await loginWithPassword(page, account);
    await page.goto('/configuracoes');
    const leave = await textAndBackground(button(page, 'Sair'));

    await page.goto(`/jogos/${id}`);
    await expect(button(page, 'Excluir jogo')).toBeVisible();
    const remove = await textAndBackground(button(page, 'Excluir jogo'));
    await button(page, 'Excluir jogo').click();
    const confirm = await textAndBackground(
      button(page.getByRole('dialog'), 'Excluir'),
    );

    for (const [name, colors] of [
      ['Sair', leave],
      ['Excluir jogo', remove],
      ['Excluir (confirmação)', confirm],
    ] as const) {
      expect(
        isRed(accentOf(colors)),
        `${name}: ${JSON.stringify(colors)}`,
      ).toBe(true);
      expect(
        contrastRatio(colors.fg, colors.bg),
        `contraste de ${name}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
});

// covers UI-PLAT-01, UI-PLAT-07, UI-PLAT-08 (S14, S15, S17, S23)
test.describe('plataformas no Detalhe', () => {
  test.use({ viewport: DESKTOP });

  test('UI-PLAT-01: o selo tem fundo cheio na cor da plataforma e "Switch 2" em branco, sem símbolo, e o leitor de tela recebe o nome uma vez só', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await createGameFull(account);
    await loginWithPassword(page, account);
    await page.goto(`/jogos/${id}`);

    const name = page.getByText('Switch 2', { exact: true });
    await expect(name).toHaveCount(1);
    await expect(name).toBeVisible();
    await expectBadgeColors(name, 'Switch 2');
    const row = page.locator('dd').filter({ hasText: 'Switch 2' }).first();
    await expect(row).toBeVisible();
    await expect(row.locator('svg')).toHaveCount(0);
    const snapshot = await row.ariaSnapshot();
    expect(snapshot.split('Switch 2').length - 1).toBe(1);
  });

  test('UI-PLAT-07: o texto do selo no Detalhe tem 4,5:1 com o fundo (Switch 2 e 3DS)', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const full = await createGameFull(account);
    const plain = await createGamePlain(account);
    await loginWithPassword(page, account);

    await page.goto(`/jogos/${full}`);
    const text = page.getByText('Switch 2', { exact: true });
    await expect(text).toBeVisible();
    await expectContrast(text, 4.5, 'selo Switch 2');

    await page.goto(`/jogos/${plain}`);
    const ds = page.getByText('3DS', { exact: true });
    await expect(ds).toHaveCount(1);
    await expect(ds).toBeVisible();
    await expectContrast(ds, 4.5, 'selo 3DS');
    await expectBadgeColors(ds, '3DS');
  });

  test('UI-PLAT-08: plataforma fora do catálogo aparece só como texto, sem selo nem erro no console', async ({
    page,
    account,
  }) => {
    const id = await createGameUnknown(account);
    const errors = collectErrors(page);
    await loginWithPassword(page, account);
    await page.goto(`/jogos/${id}`);

    const text = page.getByText('dreamcast', { exact: true });
    await expect(text).toBeVisible();
    const row = page.locator('dd').filter({ hasText: 'dreamcast' }).first();
    await expect(row).toBeVisible();
    const own = await text.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    );
    expect(own).toBe('rgba(0, 0, 0, 0)');
    expect(errors).toEqual([]);
  });
});

// covers UI-PLAT-02, UI-PLAT-07 (S14, S15, S16, S23)
for (const [label, size] of [
  ['celular', PHONE],
  ['computador', DESKTOP],
] as const) {
  test.describe(`plataformas nos resultados da busca (${label})`, () => {
    test.use({ viewport: size });

    test('UI-PLAT-02: um selo por plataforma, na ordem do catálogo, só com o nome, e o nome acessível do resultado traz os nomes', async ({
      page,
      account,
    }) => {
      await routeSearch(page);
      await loginWithPassword(page, account);
      await page.goto('/adicionar');
      await page.getByLabel('Buscar jogo').fill('zelda');

      const z1 = page.getByRole('button', { name: /Z1/ });
      await expect(z1).toBeVisible();

      await expect(z1).toHaveAccessibleName(/Switch/);
      await expect(z1).toHaveAccessibleName(/PS5/);
      const switchBadge = z1.getByText('Switch', { exact: true });
      const ps5Badge = z1.getByText('PS5', { exact: true });
      await expect(switchBadge).toHaveCount(1);
      await expect(ps5Badge).toHaveCount(1);
      await expect(switchBadge).toBeVisible();
      await expect(ps5Badge).toBeVisible();
      expect((await switchBadge.boundingBox())?.x ?? 9999).toBeLessThan(
        (await ps5Badge.boundingBox())?.x ?? 0,
      );
      await expectBadgeColors(switchBadge, 'Switch');
      await expectBadgeColors(ps5Badge, 'PS5');
      await expect(z1.locator('svg')).toHaveCount(0);
      await expect(z1.getByText('SW', { exact: true })).toHaveCount(0);
      expect(await z1.innerText()).not.toContain('Switch · PS5');
      await expect(page.getByRole('button', { name: /Z2/ })).toBeVisible();
    });

    test('UI-PLAT-02: um resultado com as dez plataformas quebra linha dentro do cartão, na ordem do catálogo, sem corte nem rolagem lateral', async ({
      page,
      account,
    }) => {
      await routeSearch(page, 'all-platforms.json');
      await loginWithPassword(page, account);
      await page.goto('/adicionar');
      await page.getByLabel('Buscar jogo').fill('dez');

      const card = page.getByRole('button', { name: /Dez Plataformas/ });
      await expect(card).toBeVisible();
      const cardBox = await card.boundingBox();
      expect(cardBox).not.toBeNull();
      const boxes: { x: number; y: number; width: number; height: number }[] =
        [];
      for (const name of NAMES) {
        const badge = card.getByText(name, { exact: true });
        await expect(badge, `selo ${name}`).toHaveCount(1);
        await expect(badge).toBeVisible();
        const box = await badge.boundingBox();
        expect(box, `caixa de ${name}`).not.toBeNull();
        if (box === null || cardBox === null) continue;
        expect(box.x, `${name} dentro do cartão`).toBeGreaterThanOrEqual(
          cardBox.x - 1,
        );
        expect(
          box.x + box.width,
          `${name} dentro do cartão`,
        ).toBeLessThanOrEqual(cardBox.x + cardBox.width + 1);
        boxes.push(box);
      }
      // catalog order is the reading order: row by row, left to right
      for (let i = 1; i < boxes.length; i += 1) {
        const a = boxes[i - 1];
        const b = boxes[i];
        if (a === undefined || b === undefined) continue;
        const sameRow = Math.abs(a.y - b.y) < a.height / 2;
        expect(
          sameRow ? b.x > a.x : b.y > a.y,
          `ordem do catálogo no selo ${NAMES[i] ?? ''}`,
        ).toBe(true);
      }
      if (size === PHONE) {
        const rows = new Set(boxes.map((box) => Math.round(box.y / 10)));
        expect(rows.size, 'quebra de linha no celular').toBeGreaterThanOrEqual(
          2,
        );
      }
      await expect(card.locator('svg')).toHaveCount(0);
      await expectNoHorizontalScroll(page);
      expect(await clippedHorizontally(page)).toEqual([]);
    });

    test('UI-PLAT-07: o texto do selo no resultado tem 4,5:1 com o fundo', async ({
      page,
      account,
    }) => {
      await routeSearch(page);
      await loginWithPassword(page, account);
      await page.goto('/adicionar');
      await page.getByLabel('Buscar jogo').fill('zelda');
      const z1 = page.getByRole('button', { name: /Z1/ });
      await expect(z1).toBeVisible();

      await expectContrast(
        z1.getByText('Switch', { exact: true }),
        4.5,
        'Switch',
      );
      await expectContrast(z1.getByText('PS5', { exact: true }), 4.5, 'PS5');
    });
  });
}

// covers UI-PLAT-03, UI-PLAT-04, UI-PLAT-05, UI-PLAT-06, UI-PLAT-07 (S14, S16, S23)
test.describe('plataformas em Configurações e nos filtros', () => {
  test.use({ viewport: DESKTOP });

  test('UI-PLAT-03: as dez plataformas aparecem como selo ao lado da chave, e o nome acessível da chave é só o nome', async ({
    page,
    account,
  }) => {
    await loginWithPassword(page, account);
    await page.goto('/configuracoes');
    await expect(page.getByRole('switch', { name: 'PS5' })).toBeVisible();

    for (const name of NAMES) {
      const item = page.getByRole('switch', { name, exact: true });
      await expect(item).toHaveAccessibleName(name);
      const row = rowOf(item);
      await expect(row, `linha de ${name}`).toHaveCount(1);
      const badge = row.getByText(name, { exact: true });
      await expect(badge, `selo de ${name}`).toHaveCount(1);
      await expect(badge).toBeVisible();
      await expect(row.locator('svg')).toHaveCount(0);
      await expectBadgeColors(badge, name);
      await expectContrast(badge, 4.5, `selo de ${name}`);
    }
  });

  test('UI-PLAT-04: as dez cores de fundo são diferentes entre si e são as do TD-03', async ({
    page,
    account,
  }) => {
    await loginWithPassword(page, account);
    await page.goto('/configuracoes');
    await expect(page.getByRole('switch', { name: 'PS5' })).toBeVisible();

    const backgrounds = new Set<string>();
    for (const name of NAMES) {
      const badge = rowOf(
        page.getByRole('switch', { name, exact: true }),
      ).getByText(name, { exact: true });
      await expect(badge).toBeVisible();
      backgrounds.add((await textAndBackground(badge)).bg.join());
    }
    expect(backgrounds.size).toBe(10);
  });

  test('UI-PLAT-03: cada chip de plataforma tem fundo cheio na cor dela e só o nome, "Todas" só o texto, e o nome acessível é só o nome', async ({
    page,
    account,
  }) => {
    await routeSearch(page);
    await loginWithPassword(page, account);
    await page.goto('/adicionar');

    const all = page.getByRole('radio', { name: 'Todas', exact: true });
    await expect(all).toHaveAccessibleName('Todas');
    await expect(all).toBeVisible();
    await expect(all.locator('svg')).toHaveCount(0);
    for (const name of ['Switch', 'Switch 2', 'PS5', 'PC', '3DS'] as const) {
      const chip = page.getByRole('radio', { name, exact: true });
      await expect(chip).toHaveAccessibleName(name);
      await expect(chip).toBeVisible();
      await expect(chip.locator('svg')).toHaveCount(0);
      expect(await chip.innerText()).toBe(name);
      await expectBadgeColors(chip, name);
      await expectContrast(chip, 4.5, `chip ${name}`);
    }
  });

  test('UI-PLAT-05: o chip escolhido ganha um contorno claro, "Todas" o perde, o leitor de tela é avisado e o foco aparece além do contorno', async ({
    page,
    account,
  }) => {
    await routeSearch(page);
    await loginWithPassword(page, account);
    await page.goto('/adicionar');
    const all = page.getByRole('radio', { name: 'Todas', exact: true });
    const ps5 = page.getByRole('radio', { name: 'PS5', exact: true });
    const pc = page.getByRole('radio', { name: 'PC', exact: true });
    await expect(all).toBeChecked();
    const allOn = await chipMarker(all);
    const ps5Off = await chipMarker(ps5);
    const pcOff = await chipMarker(pc);

    await ps5.click();
    await expect(ps5).toBeChecked();
    await expect(all).not.toBeChecked();
    await page.evaluate(() => {
      (document.activeElement as HTMLElement | null)?.blur();
    });

    const ps5On = await chipMarker(ps5);
    expect(ps5On.signature, 'PS5 escolhido ganha contorno').not.toBe(
      ps5Off.signature,
    );
    expect(
      (await chipMarker(all)).signature,
      'Todas perde o contorno',
    ).not.toBe(allOn.signature);
    expect((await chipMarker(pc)).signature, 'os outros chips não mudam').toBe(
      pcOff.signature,
    );
    expect(ps5On.luminance, 'contorno claro').toBeGreaterThan(0.5);

    await resetFocusStart(page);
    await tabTo(page, ps5);
    const ps5Focused = await chipMarker(ps5);
    expect(await focusIsVisible(page)).toBeNull();
    expect(
      ps5Focused.signature,
      'foco aparece além do contorno do escolhido',
    ).not.toBe(ps5On.signature);
    await expect(ps5).toBeChecked();
  });

  test('UI-PLAT-06: nos campos de seleção as opções de plataforma têm só o nome', async ({
    page,
    account,
  }) => {
    await routeSearch(page);
    await loginWithPassword(page, account);
    await page.goto('/adicionar');
    await page.getByLabel('Buscar jogo').fill('zelda');
    await page.getByRole('button', { name: /Z1/ }).click();

    const options = (
      await page
        .getByLabel('Plataforma', { exact: true })
        .locator('option')
        .allTextContents()
    )
      .map((text) => text.trim())
      .filter((text) => text !== '');

    expect(options.length).toBeGreaterThan(0);
    for (const option of options) {
      expect(NAMES as readonly string[], `opção "${option}"`).toContain(option);
    }
  });
});

// covers UI-GRAD-01, UI-GRAD-02 (S19)
for (const [label, size] of [
  ['celular', PHONE],
  ['computador', DESKTOP],
] as const) {
  test.describe(`degradê (${label})`, () => {
    test.use({ viewport: size });

    test(`UI-GRAD-01: cada aba tem um tom próprio no topo e Configurações usa o neutro (${label})`, async ({
      page,
      account,
    }) => {
      await loginWithPassword(page, account);
      await hideScrollbars(page);
      const tops: Rgb[] = [];
      for (const tab of TAB_PATHS) {
        await page.goto(tab.path);
        await expect(
          page.getByRole('heading', { level: 1, name: tab.name }),
        ).toBeVisible();
        await hideScrollbars(page);
        tops.push(await topSample(page));
      }
      await page.goto('/configuracoes');
      await expect(
        page.getByRole('heading', { level: 1, name: 'Configurações' }),
      ).toBeVisible();
      await hideScrollbars(page);
      const neutral = await topSample(page);

      for (const [i, a] of tops.entries()) {
        for (const [j, b] of tops.entries()) {
          if (i < j) {
            expect(
              colorDistance(a, b),
              `${TAB_PATHS[i]?.name ?? ''} x ${TAB_PATHS[j]?.name ?? ''}`,
            ).toBeGreaterThan(6);
          }
        }
        expect(
          colorDistance(a, neutral),
          `${TAB_PATHS[i]?.name ?? ''} x neutro`,
        ).toBeGreaterThan(6);
      }
    });

    test(`UI-GRAD-02: do topo à base não há linha de corte e a base é o fundo do tema (${label})`, async ({
      page,
      account,
    }) => {
      await loginWithPassword(page, account);
      for (const tab of TAB_PATHS) {
        await page.goto(tab.path);
        await expect(
          page.getByRole('heading', { level: 1, name: tab.name }),
        ).toBeVisible();
        await hideScrollbars(page);
        const bottom =
          size === PHONE
            ? Math.floor(
                (await mainNav(page).boundingBox())?.y ?? size.height,
              ) - 1
            : size.height;
        const column = await pixelColumn(page, size.width - 3, 0, bottom);

        expect(largestStep(column), `${tab.name}: degrau`).toBeLessThanOrEqual(
          4,
        );
        const background = await themeBackground(page);
        const last = column.at(-1) ?? [0, 0, 0];
        expect(
          colorDistance(last, background),
          `${tab.name}: base`,
        ).toBeLessThanOrEqual(2);
      }
    });
  });
}

async function coversLoaded(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const images = Array.from(document.images).filter((img) =>
          img.src.includes('images.igdb.com'),
        );
        return images.length > 0 && images.every((img) => img.complete);
      }),
    )
    .toBe(true);
}

// covers UI-HERO-01 .. UI-HERO-05 (S20, S21)
test.describe('topo do Detalhe no celular', () => {
  test.use({ viewport: PHONE });

  test('UI-HERO-01: a capa ampliada e desfocada colore o topo, some até o fundo do tema, sem corte, e não é anunciada', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await createGameFull(account);
    await loginWithPassword(page, account);
    await page.goto(`/jogos/${id}`);
    await coversLoaded(page);
    await hideScrollbars(page);

    const column = await pixelColumn(page, PHONE.width - 3, 0, PHONE.height);
    const top = column[8] ?? [0, 0, 0];
    expect(
      top[0] - Math.max(top[1], top[2]),
      'topo avermelhado',
    ).toBeGreaterThanOrEqual(20);
    expect(largestStep(column), 'degrau').toBeLessThanOrEqual(6);
    expect(
      colorDistance(column.at(-1) ?? [0, 0, 0], await themeBackground(page)),
    ).toBeLessThanOrEqual(2);
    await expect(page.getByRole('img', { name: /Capa de/ })).toHaveCount(1);
  });

  test('UI-HERO-01: no computador esse fundo não aparece', async ({
    page,
    account,
  }) => {
    await page.setViewportSize(DESKTOP);
    await routeCovers(page, 'red');
    const id = await createGameFull(account);
    await loginWithPassword(page, account);
    await page.goto(`/jogos/${id}`);
    await coversLoaded(page);
    await hideScrollbars(page);

    const column = await pixelColumn(page, DESKTOP.width - 3, 0, 120);
    for (const [r, g, b] of column) {
      expect(r - Math.max(g, b)).toBeLessThan(20);
    }
  });

  for (const cover of ['white', 'black'] as const) {
    test(`UI-HERO-02: com capa toda ${cover}, "Voltar" e o título têm 4,5:1`, async ({
      page,
      account,
    }) => {
      await routeCovers(page, cover);
      const id = await createGameFull(account);
      await loginWithPassword(page, account);
      await page.goto(`/jogos/${id}`);
      await coversLoaded(page);

      for (const target of [
        page.getByRole('link', { name: 'Voltar' }),
        page.getByRole('heading', { level: 1 }),
      ]) {
        await expect(target).toBeVisible();
        expect(await worstContrastOverBackdrop(target)).toBeGreaterThanOrEqual(
          4.5,
        );
      }
    });
  }

  test('UI-HERO-03: sem capa, o topo tem o degradê da aba de origem, e sem origem o do Backlog', async ({
    page,
    account,
  }) => {
    const id = await createGamePlain(account);
    await loginWithPassword(page, account);
    await hideScrollbars(page);
    await page.goto('/zerados');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Zerados' }),
    ).toBeVisible();
    const zerados = await topSample(page);
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Backlog' }),
    ).toBeVisible();
    const backlog = await topSample(page);
    expect(colorDistance(zerados, backlog)).toBeGreaterThan(6);

    await page.goto('/zerados');
    await openWithOrigin(page, `/jogos/${id}`, '/zerados');
    await expect(page.getByText('Jogo Simples').first()).toBeVisible();
    expect(colorDistance(await topSample(page), zerados)).toBeLessThanOrEqual(
      4,
    );

    // history.state survives a goto to the URL already open: leave the app first.
    await page.goto('about:blank');
    await page.goto(`/jogos/${id}`);
    await expect(page.getByText('Jogo Simples').first()).toBeVisible();
    await hideScrollbars(page);
    expect(colorDistance(await topSample(page), backlog)).toBeLessThanOrEqual(
      4,
    );
  });

  test('UI-HERO-04: enquanto a capa não responde e se ela falha, fica o degradê de De olho e o cartão mostra a inicial', async ({
    page,
    account,
  }) => {
    const held: (() => Promise<void>)[] = [];
    await page.route('https://images.igdb.com/**', (route) => {
      held.push(() => route.fulfill({ status: 404, body: '' }));
      return Promise.resolve();
    });
    const id = await createGameFull(account);
    await loginWithPassword(page, account);
    await page.goto('/de-olho');
    await expect(
      page.getByRole('heading', { level: 1, name: 'De olho' }),
    ).toBeVisible();
    await hideScrollbars(page);
    const origin = await topSample(page);

    await openWithOrigin(page, `/jogos/${id}`, '/de-olho');
    await expect(page.getByRole('link', { name: 'Voltar' })).toBeVisible();
    await expect.poll(() => held.length).toBeGreaterThan(0);
    expect(
      colorDistance(await topSample(page), origin),
      'enquanto espera',
    ).toBeLessThanOrEqual(4);

    for (const answer of held) await answer();

    await expect(page.getByRole('img', { name: /Capa de/ })).toHaveCount(0);
    await expect(page.getByText('T', { exact: true })).toBeVisible();
    expect(
      colorDistance(await topSample(page), origin),
      'com 404',
    ).toBeLessThanOrEqual(4);
  });

  test('UI-HERO-04: se a capa responde depois, o fundo passa a ser a capa', async ({
    page,
    account,
  }) => {
    const held: (() => Promise<void>)[] = [];
    await page.route('https://images.igdb.com/**', (route) => {
      held.push(() =>
        route.fulfill({
          status: 200,
          contentType: 'image/png',
          body: coverPng('red'),
        }),
      );
      return Promise.resolve();
    });
    const id = await createGameFull(account);
    await loginWithPassword(page, account);
    await page.goto('/de-olho');
    await openWithOrigin(page, `/jogos/${id}`, '/de-olho');
    await expect.poll(() => held.length).toBeGreaterThan(0);

    for (const answer of held) await answer();
    await coversLoaded(page);
    await hideScrollbars(page);

    const top = (await pixelColumn(page, PHONE.width - 3, 8, 9))[0] ?? [
      0, 0, 0,
    ];
    expect(top[0] - Math.max(top[1], top[2])).toBeGreaterThanOrEqual(20);
  });

  test('UI-HERO-05: jogo não encontrado mostra a mensagem sobre o degradê do Backlog', async ({
    page,
    account,
  }) => {
    await loginWithPassword(page, account);
    await hideScrollbars(page);
    const backlog = await topSample(page);

    await page.goto('/jogos/11111111-2222-4333-8444-555555555555');

    await expect(page.getByText('Jogo não encontrado.')).toBeVisible();
    await hideScrollbars(page);
    expect(colorDistance(await topSample(page), backlog)).toBeLessThanOrEqual(
      4,
    );
  });
});

// covers UI-DESK-01 .. UI-DESK-03 (S24)
test.describe('telas no computador', () => {
  test.use({ viewport: DESKTOP });

  test('UI-DESK-01: os resultados da busca ocupam duas ou mais colunas e a área de conteúdo tem pelo menos 880 px', async ({
    page,
    account,
  }) => {
    await routeSearch(page);
    await loginWithPassword(page, account);
    await page.goto('/adicionar');
    await page.getByLabel('Buscar jogo').fill('zelda');
    const results = page.getByRole('button', { name: /Z[123]/ });
    await expect(results).toHaveCount(3);

    const lefts = new Set<number>();
    for (const result of await results.all()) {
      lefts.add(Math.round((await result.boundingBox())?.x ?? 0));
    }
    expect(lefts.size).toBeGreaterThanOrEqual(2);
    const main = await page.locator('main').boundingBox();
    expect(main?.width ?? 0).toBeGreaterThanOrEqual(880);
  });

  test('UI-DESK-02: o Detalhe tem duas colunas começando na mesma altura, e no celular uma só', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await createGameFull(account);
    await loginWithPassword(page, account);
    await page.goto(`/jogos/${id}`);
    const cover = page.getByRole('img', { name: /Capa de/ });
    const zeradas = page.getByRole('heading', { name: 'Zeradas' });
    const history = page.getByRole('heading', {
      name: 'Histórico de lançamento',
    });
    await expect(zeradas).toBeVisible();

    const coverBox = await cover.boundingBox();
    const zeradasBox = await zeradas.boundingBox();
    const historyBox = await history.boundingBox();
    const status = await button(page, 'Zerei').boundingBox();
    expect(zeradasBox?.x ?? 0).toBeGreaterThan((coverBox?.x ?? 9999) + 100);
    expect(historyBox?.x ?? 0).toBeGreaterThan((coverBox?.x ?? 9999) + 100);
    expect(zeradasBox?.x ?? 0).toBeGreaterThan((status?.x ?? 9999) + 50);
    expect(
      Math.abs((zeradasBox?.y ?? 0) - (coverBox?.y ?? 9999)),
      'colunas na mesma altura',
    ).toBeLessThanOrEqual(48);

    await page.setViewportSize(PHONE);
    const phoneCover = await cover.boundingBox();
    const phoneZeradas = await zeradas.boundingBox();
    expect(
      Math.abs((phoneZeradas?.x ?? 0) - (phoneCover?.x ?? 9999)),
    ).toBeLessThan(40);
    expect(phoneZeradas?.y ?? 0).toBeGreaterThan(phoneCover?.y ?? 9999);
  });

  test('UI-DESK-03: Minhas plataformas ocupa duas ou mais colunas', async ({
    page,
    account,
  }) => {
    await loginWithPassword(page, account);
    await page.goto('/configuracoes');
    await expect(page.getByRole('switch', { name: 'PS5' })).toBeVisible();

    const lefts = new Set<number>();
    for (const name of NAMES) {
      const box = await page
        .getByRole('switch', { name, exact: true })
        .boundingBox();
      lefts.add(Math.round((box?.x ?? 0) / 50));
    }
    expect(lefts.size).toBeGreaterThanOrEqual(2);
  });

  test('UI-DESK-03: a entrada fica centralizada na horizontal, sem lateral', async ({
    page,
  }) => {
    await page.goto('/entrar');

    const title = page.getByRole('heading', { level: 1, name: 'SavePoint' });
    await expect(title).toBeVisible();
    await expect(sideNav(page)).toHaveCount(0);
    const box = await title.boundingBox();
    const center = (box?.x ?? 0) + (box?.width ?? 0) / 2;
    expect(Math.abs(center - DESKTOP.width / 2)).toBeLessThanOrEqual(12);
    const signIn = await page
      .getByRole('button', { name: 'Entrar com Google' })
      .boundingBox();
    const signInCenter = (signIn?.x ?? 0) + (signIn?.width ?? 0) / 2;
    expect(Math.abs(signInCenter - DESKTOP.width / 2)).toBeLessThanOrEqual(12);
  });
});

const EMPTY = [
  {
    path: '/',
    tab: 'Backlog',
    phone: 'Toque em + e escolha Backlog para colocar um jogo na fila.',
    desktop:
      'Clique em Adicionar jogo e escolha Backlog para colocar um jogo na fila.',
  },
  {
    path: '/meus-jogos',
    tab: 'Meus jogos',
    phone:
      'Toque em + e escolha Meus jogos ou Assinatura para registrar um jogo que você tem.',
    desktop:
      'Clique em Adicionar jogo e escolha Meus jogos ou Assinatura para registrar um jogo que você tem.',
  },
  {
    path: '/de-olho',
    tab: 'De olho',
    phone: 'Toque em + e escolha De olho para acompanhar um lançamento.',
    desktop:
      'Clique em Adicionar jogo e escolha De olho para acompanhar um lançamento.',
  },
  {
    path: '/zerados',
    tab: 'Zerados',
    phone:
      'Quando você zerar um jogo, ele aparece aqui. Comece adicionando jogos com o +.',
    desktop:
      'Quando você zerar um jogo, ele aparece aqui. Comece por Adicionar jogo.',
  },
] as const;

for (const [label, size] of [
  ['computador', DESKTOP],
  ['celular', PHONE],
] as const) {
  test.describe(`listas vazias (${label})`, () => {
    test.use({ viewport: size });

    // covers UI-EMPTY-01, UI-EMPTY-02 (S26)
    test(`${label === 'computador' ? 'UI-EMPTY-01' : 'UI-EMPTY-02'}: cada aba mostra só a orientação do tamanho atual`, async ({
      page,
      account,
    }) => {
      await loginWithPassword(page, account);

      for (const screen of EMPTY) {
        await page.goto(screen.path);
        await expect(
          page.getByRole('heading', { level: 1, name: screen.tab }),
        ).toBeVisible();
        const shown = size === DESKTOP ? screen.desktop : screen.phone;
        const hidden = size === DESKTOP ? screen.phone : screen.desktop;
        await expect(page.getByText(shown, { exact: true })).toBeVisible();
        await expect(page.getByText(hidden, { exact: true })).toBeHidden();
        const reading = await page.locator('body').ariaSnapshot();
        expect(reading).toContain(shown);
        expect(reading).not.toContain(hidden);
      }
    });
  });
}
