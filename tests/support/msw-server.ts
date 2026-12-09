import { setupServer } from 'msw/node';

/** MSW server shared by the unit tests; handlers are added per test. */
export const server = setupServer();
