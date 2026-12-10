import { test as base } from '@playwright/test';
import {
  createFreshAccount,
  deleteFreshAccount,
  type FreshAccount,
} from './fresh-account';

/** Playwright `test` with `account`: a new account per test, deleted at the end. */
export const test = base.extend<{ account: FreshAccount }>({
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
