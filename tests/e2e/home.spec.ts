import { expect, test } from '@playwright/test';
import { loginWithPassword } from '../support/login';

// covers CLI-TEST-03 (needs the app from `npm run env:start`), adapted in F01:
// `/` now needs a login and the environment card lives in Configurações.
test.describe('app depois do login', () => {
  test('o login abre o Backlog e Configurações mostra app e banco ok, sem erro no console', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await loginWithPassword(page);
    await page.getByRole('link', { name: 'Configurações' }).click();

    await expect(
      page.getByRole('heading', { name: 'Configurações' }),
    ).toBeVisible();
    await expect(page.getByText(/banco.*ok|ok.*banco/i)).toBeVisible();
    await expect(page.getByText(/não está respondendo/i)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('no celular (390x844) a tela de entrada e o Backlog não têm rolagem horizontal', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const overflows = (): Promise<boolean> =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );

    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'SavePoint' }),
    ).toBeVisible();
    expect(await overflows()).toBe(false);

    await loginWithPassword(page);
    expect(await overflows()).toBe(false);
  });
});
