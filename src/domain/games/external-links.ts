/**
 * External links of the detail (S11, spec 4.5): the search of each site for
 * the title. Metacritic and HowLongToBeat always; the store of the platform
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

/** S11: the links for a title on a platform key, in screen order. */
export function externalLinks(title: string, platform: string): ExternalLink[] {
  const t = encodeURIComponent(title);
  const links: ExternalLink[] = [
    { label: 'Metacritic', url: `https://www.metacritic.com/search/${t}/` },
    { label: 'HowLongToBeat', url: `https://howlongtobeat.com/?q=${t}` },
  ];
  const store = STORE_OF[platform];
  return store === undefined
    ? links
    : [...links, { label: store, url: STORE_SEARCH[store](t) }];
}
