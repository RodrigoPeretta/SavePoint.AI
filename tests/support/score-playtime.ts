import type { Locator, Page } from '@playwright/test';
import type { FreshAccount } from './fresh-account';
import { IGDB_COVER } from './layout';
import { loginWithPassword } from './login';
import {
  gameDataOk,
  igdbRow,
  mockHltb,
  mockMetacritic,
  switchRelease,
  type MockGameData,
} from './refresh-mocks';

/**
 * Helpers of the F06 e2e. Conventions the screens have to honour (the
 * developer follows them or disputes them with the tester):
 * - every row of the Detalhe is a `dt` (the label) with its `dd` inside the
 *   same parent; the new rows are labelled "Nota da crítica" and "Tempo de
 *   jogo", and their lock buttons are "Destravar Nota da crítica" and
 *   "Destravar Tempo de jogo" (as "Destravar Lançamento" is today);
 * - the panel of the Atualizar lists a change as one line of text, found by
 *   text ("Nota da crítica: 93"), and each failed source as its own message;
 * - the fields of "Editar" are labelled "Nota da crítica (0 a 100)",
 *   "Main + Extra (horas)", "Main (horas)", "Link do Metacritic" and "Link do
 *   HowLongToBeat"; the platform is the select labelled "Plataforma";
 * - the external links of the Detalhe are links named "Metacritic" and
 *   "HowLongToBeat".
 */

export const PAGE_MC = 'https://www.metacritic.com/game/hades/';
export const PAGE_HLTB = 'https://howlongtobeat.com/game/62941';

export function button(page: Page | Locator, name: string): Locator {
  return page.getByRole('button', { name, exact: true });
}

/** The row of the Detalhe with that label. */
export function row(page: Page, label: string): Locator {
  return page.locator('dt', { hasText: label }).locator('xpath=..');
}

export async function openDetail(
  page: Page,
  account: FreshAccount,
  id: string,
): Promise<void> {
  await loginWithPassword(page, account);
  await page.goto(`/jogos/${id}`);
}

/**
 * The answer with the three sources on Hades: critic score 93 on the Switch,
 * 23,6 h Main and 48,7 h Main + Extra, the same release and cover as `hadesRow`.
 */
export function hadesData(extra: MockGameData = {}): string {
  return gameDataOk({
    coverUrl: IGDB_COVER,
    genres: ['adventure'],
    releases: switchRelease('2027-03-15'),
    metacritic: mockMetacritic('hades', 93, { switch: 93, pc: 93 }),
    hltb: mockHltb(62941, 23.6, 48.7),
    ...extra,
  });
}

/** A Switch game linked to IGDB, with the release and cover that `hadesData` answers. */
export function hadesRow(
  igdbId: number,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return igdbRow(igdbId, { title: 'Hades', cover_url: IGDB_COVER, ...extra });
}

/** The columns of a game whose score and time came from the sites. */
export const AUTO_VALUES = {
  critic_score: 93,
  critic_score_origin: 'platform',
  metacritic_slug: 'hades',
  playtime_main: 23.6,
  playtime_main_extra: 48.7,
  playtime_origin: 'hltb',
  hltb_id: 62941,
} as const;
