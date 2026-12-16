import type { FreshAccount } from './fresh-account';
import { completeGame, insertGame, runnerYear, updateGame } from './games-db';

/** Title of the long game of the layout item: 80 characters, a word that never breaks. */
export const LONG_TITLE = `Titulo ${'x'.repeat(73)}`;
/** Comment of the long game: 140 characters without spaces. */
export const LONG_COMMENT = 'y'.repeat(140);

function january(year: number): string {
  return `${String(year)}-01-01`;
}

async function addDone(
  account: FreshAccount,
  game: { title: string; platform: string; cover_url?: string },
  completion: { month: string; rating?: number; comment?: string },
): Promise<string> {
  const id = await insertGame(account, {
    category_genre: 'adventure',
    ...game,
  });
  await completeGame(account, id, completion);
  return id;
}

/**
 * HISTORICO of the F10 contract in a fresh account: three completions in
 * January of the runner's year, Celeste completed twice in the year before
 * (March, then September, with the game taken out of Zerado in between) and
 * an abandoned game. Returns the id of Celeste.
 */
export async function seedHistorico(account: FreshAccount): Promise<string> {
  const year = runnerYear();
  await addDone(
    account,
    { title: 'Astro Bot', platform: 'ps5' },
    { month: january(year), rating: 8, comment: 'Muito criativo' },
  );
  await addDone(
    account,
    { title: 'Hades II', platform: 'pc' },
    { month: january(year), rating: 10 },
  );
  await addDone(
    account,
    { title: 'Metroid Dread', platform: 'switch' },
    { month: january(year) },
  );

  const celeste = await addDone(
    account,
    { title: 'Celeste', platform: 'switch' },
    { month: `${String(year - 1)}-03-01`, rating: 6 },
  );
  // complete_game refuses a game that is already Zerado: replay it first
  await updateGame(account, celeste, {
    backlog_status: 'JOGANDO',
    pre_completion_status: null,
    started_on: `${String(year - 1)}-04-01`,
  });
  await completeGame(account, celeste, {
    month: `${String(year - 1)}-09-01`,
    rating: 7,
  });

  await insertGame(account, {
    title: 'Jogo Largado',
    platform: 'pc',
    category_genre: 'adventure',
    backlog_status: 'ABANDONADO',
    abandoned_month: january(year),
  });
  return celeste;
}

/** The long game of the layout item, completed in January of the runner's year. */
export async function seedLongCompletion(
  account: FreshAccount,
): Promise<string> {
  return addDone(
    account,
    { title: LONG_TITLE, platform: 'switch2' },
    { month: january(runnerYear()), rating: 9, comment: LONG_COMMENT },
  );
}
