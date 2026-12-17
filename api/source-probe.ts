import { json } from './_lib/http.js';

/**
 * TEMPORARY (F06, PRD Q1): tells whether the published function can read the
 * score and play time pages. Fixed pages only, no input, no secrets. Removed
 * as soon as Q1 is answered.
 */

const USER_AGENT = 'SavePoint/0.1 (personal game backlog app)';
const TIMEOUT_MS = 8_000;

const PAGES = [
  {
    url: 'https://www.metacritic.com/game/hades/',
    value: /"ratingValue":(\d+)/,
  },
  {
    url: 'https://www.metacritic.com/game/donkey-kong-bananza/',
    value: /"ratingValue":(\d+)/,
  },
  {
    url: 'https://howlongtobeat.com/game/62941',
    value: /"comp_plus":(\d+)/,
  },
] as const;

async function probe(page: (typeof PAGES)[number]) {
  const startedAt = Date.now();
  try {
    const response = await fetch(page.url, {
      headers: { 'user-agent': USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = await response.text();
    return {
      url: page.url,
      status: response.status,
      bytes: body.length,
      title: /<title[^>]*>([^<]*)/.exec(body)?.[1] ?? null,
      value: page.value.exec(body)?.[1] ?? null,
      ms: Date.now() - startedAt,
    };
  } catch (error) {
    return {
      url: page.url,
      error: error instanceof Error ? error.name : 'unknown',
      ms: Date.now() - startedAt,
    };
  }
}

export async function GET(): Promise<Response> {
  return json({
    results: await Promise.all(PAGES.map(probe)),
  });
}
