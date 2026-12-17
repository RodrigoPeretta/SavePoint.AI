import type { Page } from '@playwright/test';
import { expect, test } from '../support/e2e-fixtures';
import { completeGame, insertGame, runnerYear } from '../support/games-db';
import {
  DESKTOP,
  PHONE,
  clippedHorizontally,
  expectNoHorizontalScroll,
  routeCovers,
  tabTo,
} from '../support/layout';
import { loginWithPassword } from '../support/login';
import { button, hadesRow, openDetail, row } from '../support/score-playtime';

/**
 * F06 in Zerados (the critic score on the card) and the two sizes of the new
 * rows and fields. Conventions: see `tests/support/score-playtime.ts`; the
 * cards of Zerados show the game title first, then the critic score line
 * ("Crítica: 93" or "Crítica: 82 (geral)"), then the personal one ("Nota:
 * 8/10").
 */

const MONTH = `${String(runnerYear())}-01-01`;

async function expectFits(page: Page, screen: string): Promise<void> {
  await expectNoHorizontalScroll(page);
  expect(await clippedHorizontally(page), `cortado em ${screen}`).toEqual([]);
}

test.describe('Zerados: nota da crítica no cartão', () => {
  // covers UI-DONE-01 (S16, R35, R34)
  test('UI-DONE-01: o cartão mostra "Crítica" antes da nota pessoal, "(geral)" para a nota geral, nada sem nota, e a média só usa as notas pessoais', async ({
    page,
    account,
  }) => {
    const base = { platform: 'switch', category_genre: 'adventure' };
    const alpha = await insertGame(account, {
      ...base,
      title: 'Jogo Alfa',
      critic_score: 93,
      critic_score_origin: 'platform',
    });
    const beta = await insertGame(account, {
      ...base,
      title: 'Jogo Beta',
      critic_score: 82,
      critic_score_origin: 'overall',
    });
    const gama = await insertGame(account, { ...base, title: 'Jogo Gama' });
    await completeGame(account, alpha, { month: MONTH, rating: 8 });
    await completeGame(account, beta, { month: MONTH, rating: 6 });
    await completeGame(account, gama, { month: MONTH });
    await routeCovers(page, 'red');
    await loginWithPassword(page, account);

    await page.goto('/zerados');

    await expect(page.getByText('Jogo Alfa', { exact: true })).toBeVisible();
    await expect(page.getByText('Crítica: 93')).toBeVisible();
    await expect(page.getByText('Crítica: 82 (geral)')).toBeVisible();
    await expect(page.getByText(/^Crítica:/)).toHaveCount(2);
    await expect(page.getByText('média 7', { exact: true })).toBeVisible();
    const text = await page.locator('body').innerText();
    const at = (needle: string): number => text.indexOf(needle);
    const cards = ['Jogo Alfa', 'Jogo Beta', 'Jogo Gama']
      .map((title) => ({ title, start: at(title) }))
      .toSorted((a, b) => a.start - b.start)
      .map((card, index, all) => ({
        title: card.title,
        text: text.slice(card.start, all[index + 1]?.start ?? text.length),
      }));
    const of = (title: string): string =>
      cards.find((card) => card.title === title)?.text ?? '';
    expect(of('Jogo Alfa')).toContain('Crítica: 93');
    expect(of('Jogo Alfa').indexOf('Crítica: 93')).toBeLessThan(
      of('Jogo Alfa').indexOf('Nota: 8/10'),
    );
    expect(of('Jogo Beta')).toContain('Crítica: 82 (geral)');
    expect(of('Jogo Gama')).not.toContain('Crítica');
  });
});

for (const [label, size] of [
  ['celular 390x844', PHONE],
  ['computador 1280x800', DESKTOP],
] as const) {
  // covers UI-LAYOUT-01 (S17)
  test(`UI-LAYOUT-01: Detalhe, Editar e Zerados com nota, tempo, cadeados e falhas cabem e se usam só pelo teclado (${label})`, async ({
    page,
    account,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    await routeCovers(page, 'red');
    const id = await insertGame(
      account,
      hadesRow(7050, {
        title: 'Hades com um título bem comprido para testar o corte do texto',
        critic_score: 82,
        critic_score_origin: 'overall',
        metacritic_slug: 'hades',
        playtime_main: 20,
        playtime_main_extra: 30.5,
        playtime_origin: 'igdb',
        locked_fields: ['score', 'playtime'],
        failed_sources: ['metacritic', 'hltb'],
      }),
    );
    await completeGame(account, id, { month: MONTH, rating: 9 });
    await openDetail(page, account, id);

    // Detalhe
    await expect(row(page, 'Nota da crítica')).toContainText('82 (nota geral)');
    await expect(row(page, 'Tempo de jogo')).toContainText('Fonte: IGDB');
    await expect(page.getByText('Atualização parcial')).toBeVisible();
    await expectFits(page, 'Detalhe');
    for (const name of [
      'Destravar Nota da crítica',
      'Destravar Tempo de jogo',
    ]) {
      await tabTo(page, button(page, name));
      await page.keyboard.press('Enter');
      await expect(button(page, name)).toHaveCount(0);
    }

    // Editar
    await button(page, 'Editar').click();
    const title = page.getByLabel('Título', { exact: true });
    await expect(title).toBeVisible();
    await expectFits(page, 'Editar');
    const fields = [
      ['Nota da crítica (0 a 100)', '88'],
      ['Main + Extra (horas)', '50,5'],
      ['Main (horas)', '25'],
      ['Link do Metacritic', 'https://www.metacritic.com/game/hades/'],
      ['Link do HowLongToBeat', 'https://howlongtobeat.com/game/62941'],
    ] as const;
    for (const [name, typed] of fields) {
      await title.focus();
      const field =
        name === 'Main (horas)'
          ? page.getByLabel(name, { exact: true })
          : page.getByLabel(name);
      await tabTo(page, field);
      await page.keyboard.press('ControlOrMeta+A');
      await page.keyboard.type(typed);
      await expect(field).toHaveValue(typed);
    }
    await expectFits(page, 'Editar com os campos preenchidos');

    // Zerados
    await page.goto('/zerados');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Zerados' }),
    ).toBeVisible();
    await expect(page.getByText('Crítica: 82 (geral)')).toBeVisible();
    await expectFits(page, 'Zerados');
  });
}
