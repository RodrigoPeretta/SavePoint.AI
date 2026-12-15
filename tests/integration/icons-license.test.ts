import { describe, expect, it } from 'vitest';
import { appUrl } from '../support/local-env';

// covers API-LIC-01 (S18); needs the app of `npm run env:start`
describe('licença dos desenhos', () => {
  it('API-LIC-01: /licenses/bootstrap-icons.txt traz o aviso, a licença MIT e a origem do Steam Deck', async () => {
    const response = await fetch(`${appUrl()}/licenses/bootstrap-icons.txt`);
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type') ?? '').toMatch(/^text\/plain/);
    expect(body).not.toMatch(/<html|<!doctype/i);
    expect(body).toContain('The Bootstrap Authors');
    expect(body).toContain('MIT');
    expect(body).toContain('Permission is hereby granted, free of charge');
    expect(body).toContain('Simple Icons');
    expect(body.toLowerCase()).toContain('steam deck');
  });
});
