import { z } from 'zod';

/**
 * Contract of `GET /api/games-search?q=<text>&platform=<key>` (F03 S1, S2),
 * shared by the function and the app. Platform and genre keys are the catalog
 * keys of `src/domain`; they are plain strings here because `shared/` imports
 * nothing from the project.
 */

const releasePrecisionSchema = z.enum([
  'day',
  'month',
  'quarter',
  'year',
  'tbd',
]);

/** Precision + first day of the period (null when TBD). */
export const releaseSchema = z.object({
  precision: releasePrecisionSchema,
  date: z.iso.date().nullable(),
});

/**
 * Release on one platform and where it came from (F05, R27): a region key,
 * with `:early` for early access, or `unspecified`.
 */
export const sourceReleaseSchema = releaseSchema.extend({
  origin: z.string(),
});

const gameSearchResultSchema = z.object({
  igdbId: z.number().int(),
  title: z.string(),
  /** UTC year of the first release, or null. */
  year: z.number().int().nullable(),
  coverUrl: z.url().nullable(),
  /** Catalog platform keys the game exists on, in catalog order. */
  platforms: z.array(z.string()),
  /** Catalog genre keys, in IGDB order. */
  genres: z.array(z.string()),
  /** Release per platform key of `platforms`; a missing key means no date (TBD). */
  releases: z.record(z.string(), sourceReleaseSchema),
});

export type GameSearchResult = z.infer<typeof gameSearchResultSchema>;

export const RESULTS_MAX = 20;
export const QUERY_MIN = 2;
export const QUERY_MAX = 100;

export const gameSearchResponseSchema = z.object({
  results: z.array(gameSearchResultSchema).max(RESULTS_MAX),
});

export type GameSearchResponse = z.infer<typeof gameSearchResponseSchema>;

export type GameSearchErrorReason =
  'unauthorized' | 'invalid-query' | 'invalid-platform' | 'source-down';
