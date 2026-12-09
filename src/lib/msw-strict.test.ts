import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../tests/support/msw-server';

// covers CLI-TEST-04 (S17, G10): the unit setup refuses requests nobody mocked
describe('MSW estrito nos testes unitários', () => {
  it('uma chamada externa sem handler falha em vez de chegar à rede', async () => {
    await expect(fetch('https://example.com/unmocked')).rejects.toThrow();
  });

  it('uma chamada com handler continua funcionando', async () => {
    server.use(
      http.get('https://example.com/mocked', () =>
        HttpResponse.json({ ok: true }),
      ),
    );

    const response = await fetch('https://example.com/mocked');

    expect(await response.json()).toEqual({ ok: true });
  });
});
