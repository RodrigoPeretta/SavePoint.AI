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
  test('o h1 usa a Jersey 10 servida pela origem do app, de fato carregada, e o texto da tela vazia usa a fonte do sistema', async ({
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
      /^Jersey 10/,
    );
    // F17 (S30): the family really loaded, not just named in the CSS
    const loaded = await page.evaluate(async () => {
      await document.fonts.load('400 1em "Jersey 10"', 'Backlog');
      return Array.from(document.fonts).some(
        (face) =>
          face.family.replaceAll('"', '').replaceAll("'", '') === 'Jersey 10' &&
          face.status === 'loaded',
      );
    });
    expect(loaded).toBe(true);

    const bodyFamily = await page
      .getByText('Toque em + e escolha Backlog para colocar um jogo na fila.')
      .evaluate((element) => getComputedStyle(element).fontFamily);
    expect(bodyFamily.replaceAll('"', '').replaceAll("'", '')).not.toMatch(
      /^(Chakra Petch|Jersey 10)/,
    );

    expect(fontOrigins.size).toBeGreaterThan(0);
    expect([...fontOrigins]).toEqual([new URL(baseURL ?? '').origin]);
  });
});
