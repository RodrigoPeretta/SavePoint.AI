import { expect, test, type Page } from '@playwright/test';
import { PHONE } from '../support/layout';
import { loginWithPassword } from '../support/login';

// F17: the tab gradient and the phone empty text are the phone layout.
test.use({ viewport: PHONE });

const TAB_PATHS = ['/', '/meus-jogos', '/de-olho', '/zerados'];

/** Gradient painted behind the shell: the `[data-tab]` element, else the body, else the root. */
async function shellGradient(page: Page): Promise<string> {
  return page.evaluate(() => {
    const candidates = [
      document.querySelector('[data-tab]'),
      document.body,
      document.documentElement,
    ];
    for (const element of candidates) {
      if (element === null) continue;
      const image = getComputedStyle(element).backgroundImage;
      if (image.includes('gradient')) return image;
    }
    return 'none';
  });
}

// covers UI-THEME-01 (S7)
test.describe('tema escuro e degradê por aba', () => {
  test('color-scheme escuro, degradê em cada aba, os quatro diferentes entre si e Configurações neutro', async ({
    page,
  }) => {
    await loginWithPassword(page);

    const gradients: string[] = [];
    for (const path of TAB_PATHS) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const scheme = await page.evaluate(
        () => getComputedStyle(document.documentElement).colorScheme,
      );
      expect(scheme).toBe('dark');
      const gradient = await shellGradient(page);
      expect(gradient, `degradê em ${path}`).toMatch(
        /linear-gradient|radial-gradient/,
      );
      gradients.push(gradient);
    }
    expect(new Set(gradients).size).toBe(4);

    await page.goto('/configuracoes');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Configurações' }),
    ).toBeVisible();
    const neutral = await shellGradient(page);
    expect(neutral).toMatch(/linear-gradient|radial-gradient/);
    expect(gradients).not.toContain(neutral);
  });
});

// covers UI-THEME-02 (S9)
test.describe('fonte display', () => {
  test('o h1 usa Chakra Petch servida pela origem do app e o texto da tela vazia usa a fonte do sistema', async ({
    page,
    baseURL,
  }) => {
    const fontOrigins = new Set<string>();
    page.on('request', (request) => {
      if (request.resourceType() === 'font') {
        fontOrigins.add(new URL(request.url()).origin);
      }
    });
    await loginWithPassword(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const h1Family = await page
      .getByRole('heading', { level: 1 })
      .evaluate((element) => getComputedStyle(element).fontFamily);
    expect(h1Family.replaceAll('"', '').replaceAll("'", '')).toMatch(
      /^Chakra Petch/,
    );
    const loaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return document.fonts.check('700 1em "Chakra Petch"');
    });
    expect(loaded).toBe(true);

    const bodyFamily = await page
      .getByText('Toque em + e escolha Backlog para colocar um jogo na fila.')
      .evaluate((element) => getComputedStyle(element).fontFamily);
    expect(bodyFamily.replaceAll('"', '').replaceAll("'", '')).not.toMatch(
      /^Chakra Petch/,
    );

    expect(fontOrigins.size).toBeGreaterThan(0);
    expect([...fontOrigins]).toEqual([new URL(baseURL ?? '').origin]);
  });
});

type Rgb = [number, number, number];

/**
 * Color of the platform symbol next to the platform switch (F17: the round
 * marker became a one-color symbol; the 3DS shows its abbreviation instead).
 */
async function dotColor(page: Page, name: string): Promise<Rgb> {
  return page
    .getByRole('switch', { name, exact: true })
    .evaluate((toggle, platform) => {
      const toRgb = (css: string): Rgb | null => {
        const canvas = document.createElement('canvas');
        canvas.width = 1;
        canvas.height = 1;
        const context = canvas.getContext('2d');
        if (context === null) return null;
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = css;
        context.fillRect(0, 0, 1, 1);
        const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(
          0,
          0,
          1,
          1,
        ).data;
        return a === 0 ? null : [r, g, b];
      };
      let scope = toggle.parentElement;
      for (let depth = 0; depth < 5 && scope !== null; depth += 1) {
        if (platform === '3DS') {
          for (const element of Array.from(
            scope.querySelectorAll('[aria-hidden="true"]'),
          )) {
            if (element.textContent.trim() === '3DS') {
              const color = toRgb(getComputedStyle(element).color);
              if (color !== null) return color;
            }
          }
        } else {
          const shape = scope.querySelector('svg path, svg circle, svg rect');
          if (shape !== null) {
            const fill = getComputedStyle(shape).fill;
            const color = fill === 'none' ? null : toRgb(fill);
            if (color !== null) return color;
          }
        }
        scope = scope.parentElement;
      }
      throw new Error(`no platform symbol next to "${platform}"`);
    }, name);
}

// covers UI-THEME-03 (S8, S12)
test.describe('cor por plataforma', () => {
  test('Switch e Switch 2 vermelhos, PS5 azul, PC verde, 3DS diferente e as demais com a mesma cor neutra', async ({
    page,
  }) => {
    await loginWithPassword(page);
    await page.goto('/configuracoes');
    await expect(page.getByRole('switch', { name: 'PS5' })).toBeVisible();

    const color = async (name: string): Promise<Rgb> => dotColor(page, name);
    const switch1 = await color('Switch');
    const switch2 = await color('Switch 2');
    const ps5 = await color('PS5');
    const pc = await color('PC');
    const ds3 = await color('3DS');

    const distinct = new Set([switch1, ps5, pc, ds3].map((rgb) => rgb.join()));
    expect(distinct.size).toBe(4);
    for (const [r, g, b] of [switch1, switch2]) {
      expect(r).toBeGreaterThan(g);
      expect(r).toBeGreaterThan(b);
    }
    expect(ps5[2]).toBeGreaterThan(ps5[0]);
    expect(ps5[2]).toBeGreaterThan(ps5[1]);
    expect(pc[1]).toBeGreaterThan(pc[0]);
    expect(pc[1]).toBeGreaterThan(pc[2]);

    const others = new Set<string>();
    for (const name of [
      'PS4',
      'Xbox Series',
      'Xbox One',
      'Steam Deck',
      'Celular',
    ]) {
      others.add((await color(name)).join());
    }
    expect(others.size).toBe(1);
  });
});
