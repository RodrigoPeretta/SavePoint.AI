import { expect, test, type BrowserContext } from '@playwright/test';
import { loginWithPassword, sessionKeys } from '../support/login';

type StorageState = Awaited<ReturnType<BrowserContext['storageState']>>;

const SESSION_KEY = /^sb-.*-auth-token$/;

/** Same state, with the stored session expired and impossible to renew. */
function tamper(state: StorageState): StorageState {
  const expiredJwt = [
    Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url'),
    Buffer.from('{"sub":"x","role":"authenticated","exp":1}').toString(
      'base64url',
    ),
    'invalid',
  ].join('.');
  return {
    ...state,
    origins: state.origins.map((origin) => ({
      ...origin,
      localStorage: origin.localStorage.map((item) => {
        if (!SESSION_KEY.test(item.name)) return item;
        const session = JSON.parse(item.value) as Record<string, unknown>;
        return {
          name: item.name,
          value: JSON.stringify({
            ...session,
            access_token: expiredJwt,
            expires_at: 1,
            expires_in: 0,
            refresh_token: 'invalid-refresh-token',
          }),
        };
      }),
    })),
  };
}

// covers E2E-SESSION-01 (needs the app from `npm run env:start`)
test.describe('sessão', () => {
  test('fechar e reabrir mantém a sessão, sem passar pela tela de entrada', async ({
    page,
    browser,
    baseURL,
  }) => {
    await loginWithPassword(page);
    const state = await page.context().storageState();
    await page.close();

    const context = await browser.newContext({ baseURL, storageState: state });
    const reopened = await context.newPage();
    await reopened.goto('/');

    await expect(
      reopened.getByRole('heading', { name: 'Backlog' }),
    ).toBeVisible();
    await expect(reopened).toHaveURL(/\/$/);
    await expect(reopened.getByLabel('E-mail')).toHaveCount(0);
    await expect(
      reopened.getByRole('button', { name: 'Entrar com Google' }),
    ).toHaveCount(0);
    await context.close();
  });

  // covers E2E-SESSION-02
  test('restaurar a sessão nunca mostra a tela de entrada', async ({
    page,
    browser,
    baseURL,
  }) => {
    await loginWithPassword(page);
    const state = await page.context().storageState();
    await page.close();

    const context = await browser.newContext({ baseURL, storageState: state });
    const reopened = await context.newPage();
    await reopened.addInitScript(() => {
      const check = (): void => {
        if (document.documentElement.innerText.includes('Entrar com Google')) {
          Reflect.set(window, '__sawLogin', true);
        }
      };
      new MutationObserver(check).observe(document, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    });

    await reopened.goto('/');
    await expect(
      reopened.getByRole('heading', { name: 'Backlog' }),
    ).toBeVisible();

    const sawLogin = await reopened.evaluate(
      () => Reflect.get(window, '__sawLogin') === true,
    );
    expect(sawLogin).toBe(false);
    await context.close();
  });

  // covers E2E-SESSION-03
  test('sessão expirada volta à entrada com a mensagem', async ({
    page,
    browser,
    baseURL,
  }) => {
    await loginWithPassword(page);
    const state = tamper(await page.context().storageState());
    await page.close();

    const context = await browser.newContext({ baseURL, storageState: state });
    const reopened = await context.newPage();
    await reopened.goto('/');

    await expect(reopened).toHaveURL(/\/entrar$/);
    await expect(
      reopened.getByText('Sua sessão expirou. Entre de novo.'),
    ).toBeVisible();
    await expect(reopened.getByText('Backlog')).toHaveCount(0);
    await context.close();
  });
});

// covers E2E-LOGOUT-01
test.describe('sair', () => {
  test('Sair encerra a sessão, apaga a sessão guardada e volta à entrada', async ({
    page,
  }) => {
    await loginWithPassword(page);
    await page.goto('/configuracoes');
    expect(await sessionKeys(page)).not.toEqual([]);

    await page.getByRole('button', { name: 'Sair' }).click();

    await expect(page).toHaveURL(/\/entrar$/);
    await expect(
      page.getByRole('button', { name: 'Entrar com Google' }),
    ).toBeVisible();
    await expect(page.getByText(/sua sessão expirou/i)).toHaveCount(0);
    await expect(page.getByText(/não foi possível entrar/i)).toHaveCount(0);
    expect(await sessionKeys(page)).toEqual([]);

    await page.goto('/');
    await expect(page).toHaveURL(/\/entrar$/);
    await expect(
      page.getByRole('button', { name: 'Entrar com Google' }),
    ).toBeVisible();
  });
});
