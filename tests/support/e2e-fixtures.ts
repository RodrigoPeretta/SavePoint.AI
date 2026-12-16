import { test as base } from '@playwright/test';
import {
  createFreshAccount,
  deleteFreshAccount,
  type FreshAccount,
} from './fresh-account';

/** The answer of the default `/api/game-data` route: the source is down (F05, spec 5). */
export const GAME_DATA_SOURCE_DOWN = JSON.stringify({
  sources: { igdb: { status: 'failed', reason: 'source-down' } },
});

/**
 * Playwright `test` with `account`: a new account per test, deleted at the end.
 * Since F05 saving and linking a game trigger the Atualizar, so every `page`
 * starts with a default route for `/api/game-data` (200, IGDB `failed` /
 * `source-down`): no test reaches IGDB. A test that needs other data registers
 * its own route afterwards (the last route registered wins).
 */
export const test = base.extend<{ account: FreshAccount }>({
  page: async ({ page }, use) => {
    await page.route('**/api/game-data*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: GAME_DATA_SOURCE_DOWN,
      }),
    );
    await use(page);
  },
  account: async ({ page: _page }, use) => {
    const account = await createFreshAccount();
    try {
      await use(account);
    } finally {
      await deleteFreshAccount(account);
    }
  },
});

export { expect } from '@playwright/test';
