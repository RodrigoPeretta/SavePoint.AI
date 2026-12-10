import { expect, test, type Page } from '@playwright/test';
import { loginWithPassword, sessionKeys } from '../support/login';

const BANNER = 'Sem conexão. O SavePoint precisa de internet para funcionar.';

// covers UI-OFFLINE-01 (S16)
test.describe('faixa de sem internet', () => {
  test('aparece ao perder a conexão, mantém a tela e some ao voltar', async ({
    page,
    context,
  }) => {
    await loginWithPassword(page);
    await expect(page.getByRole('alert')).toHaveCount(0);

    await context.setOffline(true);

    await expect(page.getByRole('alert')).toHaveText(BANNER);
    await expect(page.getByRole('heading', { name: 'Backlog' })).toBeVisible();
    await expect(page).toHaveURL(/\/$/);

    await context.setOffline(false);

    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  // covers UI-OFFLINE-02 (S16)
  test('também aparece na tela de entrada', async ({ page, context }) => {
    await page.goto('/entrar');
    await expect(
      page.getByRole('button', { name: 'Entrar com Google' }),
    ).toBeVisible();

    await context.setOffline(true);

    await expect(page.getByRole('alert')).toHaveText(BANNER);
    await expect(
      page.getByRole('button', { name: 'Entrar com Google' }),
    ).toBeVisible();
  });
});

async function storedSession(
  page: Page,
): Promise<{ accessToken: string; expiresAt: number } | null> {
  return page.evaluate(() => {
    const key = Object.keys(window.localStorage).find((name) =>
      /^sb-.*-auth-token$/.test(name),
    );
    if (key === undefined) return null;
    const session = JSON.parse(window.localStorage.getItem(key) ?? 'null') as {
      access_token: string;
      expires_at: number;
    } | null;
    return session === null
      ? null
      : { accessToken: session.access_token, expiresAt: session.expires_at };
  });
}

// covers E2E-OFFLINE-01 (S17)
test.describe('sessão sem internet', () => {
  test('o token vence sem conexão, a sessão continua e é renovada quando a conexão volta', async ({
    page,
    context,
  }) => {
    test.setTimeout(120_000);
    await page.clock.install();
    await loginWithPassword(page);
    const visited: string[] = [];
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) visited.push(frame.url());
    });
    const before = await storedSession(page);
    expect(before).not.toBeNull();

    await context.setOffline(true);
    await expect(page.getByRole('alert')).toHaveText(BANNER);
    await page.clock.fastForward('02:00:00');
    await page.evaluate(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(1_000);

    await expect(
      page.getByText('Sua sessão expirou. Entre de novo.'),
    ).toHaveCount(0);
    await expect(page).not.toHaveURL(/\/entrar/);
    expect(await sessionKeys(page)).not.toEqual([]);
    await expect(page.getByRole('heading', { name: 'Backlog' })).toBeVisible();

    await context.setOffline(false);
    await page.clock.fastForward(35_000);

    await expect
      .poll(async () => (await storedSession(page))?.accessToken, {
        timeout: 60_000,
      })
      .not.toBe(before?.accessToken);
    const after = await storedSession(page);
    // the server issues exp from its real clock; the page clock was moved forward, so compare with real time
    const now = Math.floor(Date.now() / 1000);
    expect(after?.expiresAt).toBeGreaterThan(now);
    await expect(page.getByRole('heading', { name: 'Backlog' })).toBeVisible();
    await expect(
      page.getByText('Sua sessão expirou. Entre de novo.'),
    ).toHaveCount(0);
    expect(visited.filter((url) => url.includes('/entrar'))).toEqual([]);
  });
});
