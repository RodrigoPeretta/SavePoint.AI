import { HowLongToBeatService, toHours } from 'howlongtobeat-ts';
import { json } from './_lib/http.js';

/**
 * TEMPORARY (F06, PRD Q1): tells whether the published function can search
 * HowLongToBeat by title. Fixed titles only, no input, no secrets. Removed as
 * soon as Q1 is answered.
 */

const TITLES = [
  'Hades',
  'Final Fantasy VI',
  'Advance Wars 1+2: Re-Boot Camp',
  'Hollow Knight: Silksong',
  'The Legend of Zelda: Ocarina of Time 3D',
  'Pokémon Legends: Z-A',
  'Donkey Kong Bananza',
] as const;

const hltb = new HowLongToBeatService({
  timeout: 8_000,
  retries: 0,
  userAgents: ['SavePoint/0.1 (personal game backlog app)'],
});

export async function GET(): Promise<Response> {
  const results = [];
  for (const title of TITLES) {
    const startedAt = Date.now();
    const found = await hltb.searchOne(title);
    const ms = Date.now() - startedAt;
    if (found.success) {
      const game = found.data;
      results.push({
        title,
        found: game?.name ?? null,
        id: game?.id ?? null,
        similarity: game?.similarity ?? null,
        main: toHours(game?.mainTime),
        mainExtra: toHours(game?.mainExtraTime),
        ms,
      });
    } else {
      results.push({
        title,
        error: found.error,
        kind: found.kind,
        status: found.status,
        ms,
      });
      break;
    }
  }
  return json({ results });
}
