import { describe, expect, it } from 'vitest';
import { appUrl } from '../support/local-env';

// covers API-SEARCH-07, API-HEALTH-02 (needs `npm run env:start` running)
describe('função local games-search', () => {
  it('GET /api/games-search sem Authorization responde 401 unauthorized', async () => {
    const response = await fetch(`${appUrl()}/api/games-search?q=zelda`);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ reason: 'unauthorized' });
  });

  it('GET /api/health continua 200 sem as variáveis Twitch (S18)', async () => {
    const response = await fetch(`${appUrl()}/api/health`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ app: 'ok', db: 'ok' });
  });
});
