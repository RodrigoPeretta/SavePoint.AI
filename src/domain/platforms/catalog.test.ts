import { describe, expect, it } from 'vitest';
import { PLATFORM_CATALOG } from './catalog';

// covers UI-SETTINGS-02 (catalog part, S12)
describe('catálogo de plataformas', () => {
  it('S12: lista as dez plataformas na ordem do catálogo, com nome e chave', () => {
    expect(PLATFORM_CATALOG).toEqual([
      { key: 'switch', name: 'Switch' },
      { key: 'switch2', name: 'Switch 2' },
      { key: 'ps5', name: 'PS5' },
      { key: 'ps4', name: 'PS4' },
      { key: 'xbox-series', name: 'Xbox Series' },
      { key: 'xbox-one', name: 'Xbox One' },
      { key: 'pc', name: 'PC' },
      { key: 'steam-deck', name: 'Steam Deck' },
      { key: '3ds', name: '3DS' },
      { key: 'mobile', name: 'Celular' },
    ]);
  });
});
