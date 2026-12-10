import { describe, expect, it } from 'vitest';
import { PLATFORM_CATALOG } from './catalog';

// covers UI-SETTINGS-02 (catalog part, S12)
describe('catálogo de plataformas', () => {
  it('S12: lista as dez plataformas na ordem do catálogo, com nome e chave', () => {
    expect(PLATFORM_CATALOG.map(({ key, name }) => ({ key, name }))).toEqual([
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

// covers SVC-PLAT-06 (platform ids, spec 4.1)
describe('catálogo de plataformas com ids do IGDB', () => {
  it('toda chave de plataforma tem ao menos um id do IGDB', () => {
    for (const platform of PLATFORM_CATALOG) {
      expect(platform.igdbIds.length, platform.key).toBeGreaterThan(0);
    }
  });

  it('steam-deck busca como PC e mobile como Android e iOS', () => {
    const ids = (key: string): readonly number[] | undefined =>
      PLATFORM_CATALOG.find((platform) => platform.key === key)?.igdbIds;

    expect(ids('steam-deck')).toEqual([6]);
    expect(ids('mobile')).toEqual([34, 39]);
  });

  it('os ids das demais plataformas são os da spec 4.1', () => {
    const ids = Object.fromEntries(
      PLATFORM_CATALOG.map((platform) => [platform.key, platform.igdbIds]),
    );

    expect(ids).toMatchObject({
      switch: [130],
      switch2: [508],
      ps5: [167],
      ps4: [48],
      'xbox-series': [169],
      'xbox-one': [49],
      pc: [6],
      '3ds': [37],
    });
  });
});
