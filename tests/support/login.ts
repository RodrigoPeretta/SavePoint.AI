import { expect, type Page } from '@playwright/test';

/** Seed account of the local stack (AGENTS.md "Environment"). */
export const SEED_USER = {
  email: 'dev@savepoint.local',
  password: 'savepoint-dev',
} as const;

/**
 * Signs in through the local e-mail and password form of the entry screen
 * (needs VITE_LOCAL_PASSWORD_LOGIN=true, which `env:start` writes) and waits for
 * the Backlog screen. Reused by the e2e of the next features.
 */
export async function loginWithPassword(
  page: Page,
  credentials: { email: string; password: string } = SEED_USER,
): Promise<void> {
  await page.goto('/entrar');
  await page.getByLabel('E-mail').fill(credentials.email);
  await page.getByLabel('Senha').fill(credentials.password);
  await page.getByRole('button', { name: 'Entrar com senha' }).click();
  await expect(page.getByRole('heading', { name: 'Backlog' })).toBeVisible();
}

/** Names of the localStorage keys that hold the Supabase session. */
export async function sessionKeys(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Object.keys(window.localStorage).filter((key) =>
      /^sb-.*-auth-token$/.test(key),
    ),
  );
}

/** Collects console errors and uncaught page errors of `page`. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** Records every request of `page` whose URL contains `/rest/v1/`. */
export function collectDataRequests(page: Page): string[] {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/rest/v1/')) requests.push(request.url());
  });
  return requests;
}
