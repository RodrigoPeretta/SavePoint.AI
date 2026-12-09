import { describe, expect, it } from 'vitest';
import { createTestUser } from '../factories/user';
import { createAdminClient, createPublicClient } from '../support/admin-client';
import { appUrl } from '../support/local-env';

let createdId = '';

// covers CLI-TEST-02, CLI-TEST-06, API-HEALTH-01, API-KEEPALIVE-01, CLI-ENV-11 (needs `npm run env:start` running)
describe('public.health() na pilha local', () => {
  it('conta da factory chama public.health() autenticada e recebe ok', async () => {
    const user = await createTestUser();

    const result = await user.client.rpc('health');

    expect(result.error).toBeNull();
    expect(result.data).toBe('ok');
  });

  it('a chave pública sem login também chama public.health()', async () => {
    const result = await createPublicClient().rpc('health');

    expect(result.error).toBeNull();
    expect(result.data).toBe('ok');
  });

  it('a conta da factory existe durante o teste', async () => {
    const user = await createTestUser();
    createdId = user.id;

    const found = await createAdminClient().auth.admin.getUserById(user.id);

    expect(found.data.user?.email).toBe(user.email);
  });

  it('a factory apagou a conta do teste anterior (CLI-TEST-06)', async () => {
    expect(createdId).not.toBe('');

    const found = await createAdminClient().auth.admin.getUserById(createdId);

    expect(found.data.user).toBeNull();
  });

  it('GET /api/health responde 200 com app e db ok, sem token', async () => {
    const response = await fetch(`${appUrl()}/api/health`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ app: 'ok', db: 'ok' });
  });

  it('GET /api/keepalive responde 200 com db ok, sem token', async () => {
    const response = await fetch(`${appUrl()}/api/keepalive`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ db: 'ok' });
  });

  it('o usuário do seed entra com e-mail e senha no Auth local', async () => {
    const login = await createPublicClient().auth.signInWithPassword({
      email: 'dev@savepoint.local',
      password: 'savepoint-dev',
    });

    expect(login.error).toBeNull();
    expect(login.data.session?.access_token).toBeTruthy();
  });
});
