import { test as base } from './e2e-fixtures';
import {
  createFreshAccount,
  deleteFreshAccount,
  type FreshAccount,
} from './fresh-account';
import { PHOTO_URL } from './layout';

interface LayoutFixtures {
  /** GOOGLE_LIKE_ACCOUNT: a session with a full name and a photo. */
  googleAccount: FreshAccount;
  /** LONG_NAME_ACCOUNT: like the previous one, with an 80-character name without spaces. */
  longNameAccount: FreshAccount;
}

export const LONG_NAME = 'N'.repeat(80);

/** Playwright `test` of the F17 layout specs: the F02 fixtures plus accounts with a name and a photo. */
export const test = base.extend<LayoutFixtures>({
  googleAccount: async ({ page: _page }, use) => {
    const account = await createFreshAccount({
      userMetadata: { full_name: 'Rodrigo Teste', avatar_url: PHOTO_URL },
    });
    try {
      await use(account);
    } finally {
      await deleteFreshAccount(account);
    }
  },
  longNameAccount: async ({ page: _page }, use) => {
    const account = await createFreshAccount({
      userMetadata: { full_name: LONG_NAME, avatar_url: PHOTO_URL },
    });
    try {
      await use(account);
    } finally {
      await deleteFreshAccount(account);
    }
  },
});

export { expect } from './e2e-fixtures';
