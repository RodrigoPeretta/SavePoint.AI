import { expect, test } from '../support/e2e-fixtures';
import { readPreferences } from '../support/fresh-account';
import { loginWithPassword } from '../support/login';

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
];
const DEFAULT_ON = ['Switch', 'Switch 2', 'PS5', 'PC', '3DS'];

test.describe('Configurações', () => {
  test.beforeEach(async ({ page, account }) => {
    await loginWithPassword(page, account);
    await page.goto('/configuracoes');
    await expect(page.getByRole('switch', { name: 'PS5' })).toBeVisible();
    await expect(page.getByRole('switch', { name: 'PS5' })).toBeEnabled();
  });

  // covers UI-SETTINGS-02 (R4, S11, S12)
  test('R4: uma conta nova mostra os cartões na ordem, as dez plataformas com o padrão ligado e o Som desligado', async ({
    page,
  }) => {
    const text = await page.locator('body').innerText();
    const positions = [
      'Minhas plataformas',
      'Som',
      'Dados',
      'Conta',
      'Ambiente',
    ].map((title) => text.indexOf(title));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual(positions.toSorted((a, b) => a - b));

    const switches = page.getByRole('switch');
    await expect(switches).toHaveCount(11);
    for (const [index, name] of NAMES.entries()) {
      const item = switches.nth(index);
      await expect(item).toHaveAccessibleName(name);
      if (DEFAULT_ON.includes(name)) {
        await expect(item).toBeChecked();
      } else {
        await expect(item).not.toBeChecked();
      }
    }
    await expect(page.getByRole('switch', { name: 'Som' })).not.toBeChecked();
    await expect(page.getByRole('button', { name: /Importar/ })).toBeDisabled();
    await expect(page.getByRole('button', { name: /Exportar/ })).toBeDisabled();
    await expect(page.getByText('Em breve')).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Sair' })).toBeVisible();
  });

  // covers UI-SETTINGS-03 (R5, S13)
  test('R5: desligar PS5 grava, persiste depois de recarregar e mantém as outras quatro do padrão', async ({
    page,
    account,
  }) => {
    await page.getByRole('switch', { name: 'PS5' }).click();
    await expect(page.getByRole('switch', { name: 'PS5' })).not.toBeChecked();

    await expect
      .poll(async () =>
        (await readPreferences(account))?.my_platforms?.includes('ps5'),
      )
      .toBe(false);

    await page.reload();
    await expect(page.getByRole('switch', { name: 'PC' })).toBeChecked();
    await expect(
      page.getByRole('switch', { name: 'PS5', exact: true }),
    ).not.toBeChecked();
    for (const name of ['Switch', 'Switch 2', 'PC', '3DS']) {
      await expect(
        page.getByRole('switch', { name, exact: true }),
      ).toBeChecked();
    }
  });

  // covers UI-SETTINGS-04 (S13)
  test('ligar Steam Deck persiste junto com as cinco do padrão', async ({
    page,
    account,
  }) => {
    await page.getByRole('switch', { name: 'Steam Deck' }).click();
    await expect(
      page.getByRole('switch', { name: 'Steam Deck' }),
    ).toBeChecked();
    await expect
      .poll(async () => (await readPreferences(account))?.my_platforms)
      .toContain('steam-deck');

    await page.reload();
    await expect(page.getByRole('switch', { name: 'PC' })).toBeChecked();
    for (const name of [...DEFAULT_ON, 'Steam Deck']) {
      await expect(
        page.getByRole('switch', { name, exact: true }),
      ).toBeChecked();
    }
  });

  // covers UI-SETTINGS-05 (R6)
  test('R6: a última plataforma não pode ser desligada e a mensagem aparece', async ({
    page,
    account,
  }) => {
    for (const name of ['Switch', 'Switch 2', 'PS5', '3DS']) {
      const item = page.getByRole('switch', { name, exact: true });
      await item.click();
      await expect(item).not.toBeChecked();
      await expect(item).toBeEnabled();
    }
    await expect
      .poll(async () => (await readPreferences(account))?.my_platforms)
      .toEqual(['pc']);

    await page.getByRole('switch', { name: 'PC', exact: true }).click();

    await expect(
      page.getByText('Mantenha pelo menos uma plataforma.'),
    ).toBeVisible();
    await expect(
      page.getByRole('switch', { name: 'PC', exact: true }),
    ).toBeChecked();
    await page.reload();
    await expect(
      page.getByRole('switch', { name: 'PC', exact: true }),
    ).toBeChecked();
    expect((await readPreferences(account))?.my_platforms).toEqual(['pc']);
  });

  // covers UI-SETTINGS-06 (S14)
  test('ligar o Som persiste depois de recarregar e grava sound_enabled', async ({
    page,
    account,
  }) => {
    await page.getByRole('switch', { name: 'Som' }).click();
    await expect(page.getByRole('switch', { name: 'Som' })).toBeChecked();
    await expect
      .poll(async () => (await readPreferences(account))?.sound_enabled)
      .toBe(true);

    await page.reload();
    await expect(page.getByRole('switch', { name: 'Som' })).toBeChecked();
  });

  // covers UI-SETTINGS-07 (S15)
  test('falha ao salvar mostra o erro e o interruptor de PS5 volta a ligado', async ({
    page,
  }) => {
    await page.route('**/rest/v1/account_preferences*', async (route) => {
      if (route.request().method() === 'GET') {
        await route.continue();
      } else {
        await route.fulfill({ status: 500, body: '{"message":"falha"}' });
      }
    });

    await page.getByRole('switch', { name: 'PS5' }).click();

    await expect(
      page.getByText('Não foi possível salvar. Tente de novo.'),
    ).toBeVisible();
    await expect(page.getByRole('switch', { name: 'PS5' })).toBeChecked();
  });
});
