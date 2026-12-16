import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../support/e2e-fixtures';
import {
  createGameFull,
  DESKTOP,
  PHONE,
  routeCovers,
  sideNav,
} from '../support/layout';
import { loginWithPassword } from '../support/login';

const SCREENS = [
  ['/', 'Backlog'],
  ['/meus-jogos', 'Meus jogos'],
  ['/de-olho', 'De olho'],
  ['/zerados', 'Zerados'],
  ['/adicionar', 'Adicionar jogo'],
  ['/configuracoes', 'Configurações'],
] as const;

interface Typeface {
  family: string;
  weight: string;
}

function typeface(locator: Locator): Promise<Typeface> {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      family: style.fontFamily.replaceAll('"', '').replaceAll("'", ''),
      weight: style.fontWeight,
    };
  });
}

/** True when a face of the family is really loaded (document.fonts), not just named in the CSS. */
async function familyLoaded(
  page: Page,
  family: string,
  weight = 400,
): Promise<boolean> {
  return page.evaluate(
    async ([name, wght]) => {
      await document.fonts.load(`${String(wght)} 1em "${name}"`, 'Backlog çõ');
      return Array.from(document.fonts).some(
        (face) =>
          face.family.replaceAll('"', '').replaceAll("'", '') === name &&
          face.status === 'loaded',
      );
    },
    [family, weight] as const,
  );
}

/** The glyphs of `text` are drawn by `family` (their widths differ from the fallback's). */
async function drawnBy(
  page: Page,
  family: string,
  text: string,
): Promise<boolean> {
  return page.evaluate(
    async ([name, sample]) => {
      await document.fonts.load(`32px "${name}"`, sample);
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      if (context === null) return false;
      return Array.from(sample).every((char) => {
        context.font = `32px "${name}", monospace`;
        const withFamily = context.measureText(char).width;
        context.font = '32px monospace';
        const fallback = context.measureText(char).width;
        return withFamily !== fallback;
      });
    },
    [family, text] as const,
  );
}

// covers UI-TITLE-01 (S30)
for (const [label, size] of [
  ['celular', PHONE],
  ['computador', DESKTOP],
] as const) {
  test.describe(`títulos em Jersey 10 (${label})`, () => {
    test.use({ viewport: size });

    test('UI-TITLE-01: o título de cada tela e o "SavePoint" usam a Jersey 10 carregada do app, em peso normal', async ({
      page,
      account,
    }) => {
      const fontHosts = new Set<string>();
      page.on('request', (request) => {
        if (request.resourceType() === 'font') {
          fontHosts.add(new URL(request.url()).origin);
        }
      });
      await loginWithPassword(page, account);

      for (const [path, title] of SCREENS) {
        await page.goto(path);
        const heading = page.getByRole('heading', { level: 1, name: title });
        await expect(heading).toBeVisible();
        const face = await typeface(heading);
        expect(face.family, `título de ${title}`).toMatch(/^Jersey 10/);
        expect(face.weight, `peso do título de ${title}`).toBe('400');
      }
      expect(await familyLoaded(page, 'Jersey 10')).toBe(true);
      expect(
        await drawnBy(page, 'Jersey 10', 'çõ'),
        'ç e õ na mesma fonte',
      ).toBe(true);
      expect(
        [...fontHosts].every((host) => host === new URL(page.url()).origin),
      ).toBe(true);

      await page.goto('/');
      await expect(
        page.getByRole('heading', { level: 1, name: 'Backlog' }),
      ).toBeVisible();
      const brandScope =
        size === DESKTOP ? sideNav(page) : page.locator('body');
      const brand = brandScope
        .getByText('SavePoint', { exact: true })
        .filter({ visible: true });
      await expect(brand).toHaveCount(1);
      const brandFace = await typeface(brand);
      expect(brandFace.family, 'SavePoint ao lado do logotipo').toMatch(
        /^Jersey 10/,
      );
      expect(brandFace.weight).toBe('400');
    });
  });
}

// covers UI-TITLE-02 (S30)
test.describe('o que continua em Chakra Petch', () => {
  test.use({ viewport: DESKTOP });

  test('UI-TITLE-02: o nome do jogo, os títulos de cartão, de diálogo e da lista vazia continuam em Chakra Petch', async ({
    page,
    account,
  }) => {
    await routeCovers(page, 'red');
    const id = await createGameFull(account);
    await loginWithPassword(page, account);

    await page.goto('/');
    const empty = page.getByText('Nenhum jogo ainda.', { exact: true });
    await expect(empty).toBeVisible();
    expect((await typeface(empty)).family).toMatch(/^Chakra Petch/);

    await page.goto(`/jogos/${id}`);
    const gameTitle = page.getByRole('heading', {
      level: 1,
      name: /^Titulo muito longo/,
    });
    await expect(gameTitle).toBeVisible();
    expect((await typeface(gameTitle)).family, 'nome do jogo').toMatch(
      /^Chakra Petch/,
    );
    await expect(
      page.getByRole('heading', { level: 2, name: 'Zeradas' }),
    ).toBeVisible();
    const cards = page.getByRole('heading', { level: 2 });
    for (const card of await cards.all()) {
      expect((await typeface(card)).family, 'título de cartão').toMatch(
        /^Chakra Petch/,
      );
    }
    await page.getByRole('button', { name: 'Zerei', exact: true }).click();
    const dialogTitle = page.getByRole('dialog').getByRole('heading').first();
    await expect(dialogTitle).toBeVisible();
    expect((await typeface(dialogTitle)).family, 'título do diálogo').toMatch(
      /^Chakra Petch/,
    );
    expect(await familyLoaded(page, 'Chakra Petch', 700)).toBe(true);
  });
});
