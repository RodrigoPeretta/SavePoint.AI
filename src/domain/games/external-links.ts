import type { GameState } from './game.js';
import { hltbUrl, metacriticUrl } from './source-links.js';

/**
 * External links of the detail (S11, spec 4.5): the exact page of the game on
 * Metacritic and HowLongToBeat when it is known (F06 S13), else the search of
 * each site for the title. Metacritic and HowLongToBeat always; the store of the platform
 * (Deku Deals, PS Store, Steam) when it has one.
 */

export interface ExternalLink {
  readonly label: string;
  readonly url: string;
}

type Store = 'Deku Deals' | 'PS Store' | 'Steam';

const STORE_OF: Readonly<Record<string, Store>> = {
  switch: 'Deku Deals',
  switch2: 'Deku Deals',
  ps5: 'PS Store',
  ps4: 'PS Store',
  pc: 'Steam',
  'steam-deck': 'Steam',
};

const STORE_SEARCH: Readonly<Record<Store, (title: string) => string>> = {
  'Deku Deals': (t) => `https://www.dekudeals.com/search?q=${t}`,
  'PS Store': (t) => `https://store.playstation.com/pt-br/search/${t}`,
  Steam: (t) => `https://store.steampowered.com/search/?term=${t}`,
};

type KnownPages = Pick<GameState, 'metacriticSlug' | 'hltbId'>;

const NO_PAGES: KnownPages = { metacriticSlug: null, hltbId: null };

/** S11: the links for a title on a platform key, in screen order. */
export function externalLinks(
  title: string,
  platform: string,
  { metacriticSlug, hltbId }: Readonly<KnownPages> = NO_PAGES,
): ExternalLink[] {
  const t = encodeURIComponent(title);
  const links: ExternalLink[] = [
    {
      label: 'Metacritic',
      url:
        metacriticSlug === null
          ? `https://www.metacritic.com/search/${t}/`
          : metacriticUrl(metacriticSlug),
    },
    {
      label: 'HowLongToBeat',
      url:
        hltbId === null ? `https://howlongtobeat.com/?q=${t}` : hltbUrl(hltbId),
    },
  ];
  const store = STORE_OF[platform];
  return store === undefined
    ? links
    : [...links, { label: store, url: STORE_SEARCH[store](t) }];
}
