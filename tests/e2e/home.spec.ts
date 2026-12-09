import { expect, test } from '@playwright/test';

// covers CLI-TEST-03, UI-HOME-01 (needs the app from `npm run env:start`)
test.describe('página inicial', () => {
  test('mostra SavePoint e app e banco ok, sem erro no console', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto('/');

    await expect(
      page.getByRole('heading', { name: 'SavePoint' }),
    ).toBeVisible();
    await expect(page.getByText(/banco.*ok|ok.*banco/i)).toBeVisible();
    await expect(page.getByText(/não está respondendo/i)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('no celular (390x844) não tem rolagem horizontal', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'SavePoint' }),
    ).toBeVisible();

    const overflows = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(overflows).toBe(false);
  });
});
