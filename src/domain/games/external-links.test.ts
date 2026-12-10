import { describe, expect, it } from 'vitest';
import { externalLinks } from './external-links';

const TITLE = 'Zelda: Echoes';
const ENCODED = 'Zelda%3A%20Echoes';

function labels(platform: string): string[] {
  return externalLinks(TITLE, platform).map((link) => link.label);
}

function urlOf(platform: string, label: string): string | undefined {
  return externalLinks(TITLE, platform).find((link) => link.label === label)
    ?.url;
}

// covers SVC-LINKS-01 (S11, spec 4.5)
describe('S11: links externos por plataforma', () => {
  it('S11: toda plataforma tem Metacritic e HowLongToBeat com o título codificado', () => {
    for (const platform of [
      'switch',
      'switch2',
      'ps5',
      'ps4',
      'pc',
      'steam-deck',
      '3ds',
    ]) {
      expect(urlOf(platform, 'Metacritic'), platform).toBe(
        `https://www.metacritic.com/search/${ENCODED}/`,
      );
      expect(urlOf(platform, 'HowLongToBeat'), platform).toBe(
        `https://howlongtobeat.com/?q=${ENCODED}`,
      );
    }
  });

  it('S11: Switch e Switch 2 têm Deku Deals', () => {
    for (const platform of ['switch', 'switch2']) {
      expect(urlOf(platform, 'Deku Deals'), platform).toBe(
        `https://www.dekudeals.com/search?q=${ENCODED}`,
      );
    }
  });

  it('S11: PS5 e PS4 têm PS Store em pt-br', () => {
    for (const platform of ['ps5', 'ps4']) {
      expect(urlOf(platform, 'PS Store'), platform).toBe(
        `https://store.playstation.com/pt-br/search/${ENCODED}`,
      );
    }
  });

  it('S11: PC e Steam Deck têm Steam', () => {
    for (const platform of ['pc', 'steam-deck']) {
      expect(urlOf(platform, 'Steam'), platform).toBe(
        `https://store.steampowered.com/search/?term=${ENCODED}`,
      );
    }
  });

  it('S11: cada plataforma tem só a sua loja, e o 3DS não tem loja', () => {
    expect(labels('switch')).toEqual([
      'Metacritic',
      'HowLongToBeat',
      'Deku Deals',
    ]);
    expect(labels('ps5')).toEqual(['Metacritic', 'HowLongToBeat', 'PS Store']);
    expect(labels('pc')).toEqual(['Metacritic', 'HowLongToBeat', 'Steam']);
    expect(labels('3ds')).toEqual(['Metacritic', 'HowLongToBeat']);
  });
});
