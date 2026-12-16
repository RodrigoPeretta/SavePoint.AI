import { z } from 'zod';
import { releaseSchema, sourceReleaseSchema } from './games-search.js';

/**
 * Contract of `GET /api/game-data?igdbId=<n>` (F05 S1, S2), shared by the
 * function and the app: the status of each source, with its data when it
 * answered. The function answers 200 even when a source fails.
 */

const igdbDataSchema = z.object({
  coverUrl: z.url().nullable(),
  /** Catalog genre keys, in IGDB order. */
  genres: z.array(z.string()),
  /** Release per catalog platform key; a missing key means IGDB has no record. */
  releases: z.record(z.string(), sourceReleaseSchema),
  /**
   * Per platform key, the release of each origin (R28). Empty when a function
   * published before this field answers: an origin change is then not a delay.
   */
  releasesByOrigin: z
    .record(z.string(), z.record(z.string(), releaseSchema))
    .default({}),
});

export type IgdbGameData = z.infer<typeof igdbDataSchema>;

const igdbSourceSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), data: igdbDataSchema }),
  z.object({
    status: z.literal('failed'),
    /** `not-found`: IGDB no longer has the id. */
    reason: z.enum(['source-down', 'not-found']),
  }),
]);

export const gameDataResponseSchema = z.object({
  sources: z.object({ igdb: igdbSourceSchema }),
});

export type GameDataResponse = z.infer<typeof gameDataResponseSchema>;

export type GameDataErrorReason = 'unauthorized' | 'invalid-id';
