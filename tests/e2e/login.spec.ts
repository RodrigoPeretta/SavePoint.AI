import { expect, test } from '@playwright/test';
import { requireLocalEnv } from '../support/local-env';
import {
  collectDataRequests,
  collectErrors,
  loginWithPassword,
  SEED_USER,
} from '../support/login';

const NOT_AUTHORIZED_PARAMS =
  '?error=server_error&error_code=unexpected_failure&error_description=' +
  encodeURIComponent('Database error saving new user: not_authorized');

// covers UI-ACCESS-01 (needs the app from `npm run env:start`)
test.describe('acesso sem login', () => {
  for (const path of ['/', '/configuracoes', '/rota-que-nao-existe']) {
    test(`sem sessão, ${path} mostra só a tela de entrada e não pede dados`, async ({
      page,
    }) => {
      const dataRequests = collectDataRequests(page);

      await page.goto(path);

      await expect(page).toHaveURL(/\/entrar$/);
      await expect(
        page.getByRole('heading', { name: 'SavePoint' }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Entrar com Google' }),
      ).toBeVisible();
      await expect(page.getByText('Backlog')).toHaveCount(0);
      await expect(page.getByText('Configurações')).toHaveCount(0);
      await expect(page.getByText('Sair')).toHaveCount(0);
      expect(dataRequests).toEqual([]);
    });
  }
});

// covers UI-ACCESS-02
test.describe('acesso com login', () => {
  test('com sessão, /entrar e uma rota desconhecida levam ao Backlog', async ({
    page,
  }) => {
    await loginWithPassword(page);

    await page.goto('/entrar');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Backlog' })).toBeVisible();

    await page.goto('/rota-que-nao-existe');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Backlog' })).toBeVisible();
  });
});

// covers UI-LOGIN-01..05
test.describe('tela de entrada', () => {
  test('"Entrar com Google" vai para o authorize do Supabase com provider, redirect_to e PKCE', async ({
    page,
  }) => {
    const supabaseUrl = requireLocalEnv('SUPABASE_URL');
    await page.route('**/auth/v1/authorize**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: 'authorize',
      }),
    );
    await page.goto('/entrar');
    const origin = new URL(page.url()).origin;

    const authorize = page.waitForRequest((request) =>
      request.url().includes('/auth/v1/authorize'),
    );
    await page.getByRole('button', { name: 'Entrar com Google' }).click();
    const url = new URL((await authorize).url());

    expect(url.origin + url.pathname).toBe(`${supabaseUrl}/auth/v1/authorize`);
    expect(url.searchParams.get('provider')).toBe('google');
    expect(url.searchParams.get('redirect_to')).toMatch(
      new RegExp(`^${origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
    );
    expect(url.searchParams.get('code_challenge')).toBeTruthy();
  });

  test('volta barrada pelo hook mostra "Acesso não autorizado" e não pede dados', async ({
    page,
  }) => {
    const dataRequests = collectDataRequests(page);

    await page.goto(`/entrar${NOT_AUTHORIZED_PARAMS}`);

    await expect(page.getByText('Acesso não autorizado')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Entrar com Google' }),
    ).toBeVisible();
    await expect(page.getByText('Backlog')).toHaveCount(0);
    expect(dataRequests).toEqual([]);
  });

  test('outro erro na volta mostra a mensagem genérica', async ({ page }) => {
    await page.goto('/entrar?error=server_error');

    await expect(
      page.getByText('Não foi possível entrar. Tente de novo.'),
    ).toBeVisible();
    await expect(page.getByText('Acesso não autorizado')).toHaveCount(0);
  });

  test('login local com senha abre o Backlog', async ({ page }) => {
    await loginWithPassword(page);

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Backlog' })).toBeVisible();
    await expect(page.getByText('Nenhum jogo ainda.')).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Configurações' }),
    ).toBeVisible();
  });

  test('senha errada mostra o erro e fica na entrada', async ({ page }) => {
    await page.goto('/entrar');
    await page.getByLabel('E-mail').fill(SEED_USER.email);
    await page.getByLabel('Senha').fill('senha-errada');
    await page.getByRole('button', { name: 'Entrar com senha' }).click();

    await expect(page.getByText('E-mail ou senha incorretos.')).toBeVisible();
    await expect(page).toHaveURL(/\/entrar$/);
  });
});

// covers UI-SETTINGS-01
test.describe('Configurações', () => {
  test('mostra Sair e o cartão Ambiente com app e banco ok', async ({
    page,
  }) => {
    await loginWithPassword(page);

    await page.getByRole('link', { name: 'Configurações' }).click();

    await expect(page).toHaveURL(/\/configuracoes$/);
    await expect(
      page.getByRole('heading', { name: 'Configurações' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sair' })).toBeVisible();
    await expect(page.getByText('Ambiente')).toBeVisible();
    await expect(page.getByText(/app.*ok/i)).toBeVisible();
    await expect(page.getByText(/banco.*ok|ok.*banco/i)).toBeVisible();
  });
});

// covers UI-LAYOUT-01
test.describe('layout no celular', () => {
  test('entrada, Backlog e Configurações: sem rolagem horizontal e sem erro no console', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = collectErrors(page);
    const overflows = (): Promise<boolean> =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );

    await page.goto('/entrar');
    await expect(
      page.getByRole('button', { name: 'Entrar com Google' }),
    ).toBeVisible();
    expect(await overflows()).toBe(false);

    await loginWithPassword(page);
    expect(await overflows()).toBe(false);

    await page.getByRole('link', { name: 'Configurações' }).click();
    await expect(page.getByText(/banco.*ok|ok.*banco/i)).toBeVisible();
    expect(await overflows()).toBe(false);

    expect(errors).toEqual([]);
  });
});
