import { z } from 'zod';
import { releaseSchema, sourceReleaseSchema } from './games-search.js';

/**
 * Contract of `GET /api/game-data?igdbId=<n>` (F05 S1, S2; F06 4.3), shared by
 * the function and the app: the status of each source, with its data when it
 * answered. The function answers 200 even when a source fails. What an answer
 * leaves out reads as not asked, so one with only `igdb` is still valid.
 */

const hoursSchema = z.number().positive().nullable();
const scoreSchema = z.number().int().min(0).max(100);

const NO_TIMES = { status: 'ok' as const, main: null, mainExtra: null };
const SKIPPED = { status: 'skipped' as const };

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
  /** Hours; `failed` when only the query of the time failed. */
  playtime: z
    .discriminatedUnion('status', [
      z.object({
        status: z.literal('ok'),
        main: hoursSchema,
        mainExtra: hoursSchema,
      }),
      z.object({ status: z.literal('failed') }),
    ])
    .default(NO_TIMES),
});

export type IgdbGameData = z.infer<typeof igdbDataSchema>;

const failedSchema = z.object({
  status: z.literal('failed'),
  /** `not-found`: the source no longer has the id or the page. */
  reason: z.enum(['source-down', 'not-found']),
});

const igdbSourceSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), data: igdbDataSchema }),
  failedSchema,
]);

const metacriticDataSchema = z.object({
  /** Address of the page that was read. */
  slug: z.string(),
  overall: scoreSchema.nullable(),
  /** Score per catalog platform key; a missing key means no score on it. */
  platforms: z.record(z.string(), scoreSchema),
});

const hltbDataSchema = z.object({
  /** Id of the page that was read. */
  id: z.number().int().positive(),
  main: hoursSchema,
  mainExtra: hoursSchema,
});

/** `none`: looked for it and no page is the game's (R37); `skipped`: not asked. */
const noDataSchemas = [
  z.object({ status: z.literal('none') }),
  z.object({ status: z.literal('skipped') }),
  failedSchema,
] as const;

const metacriticSourceSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), data: metacriticDataSchema }),
  ...noDataSchemas,
]);

const hltbSourceSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), data: hltbDataSchema }),
  ...noDataSchemas,
]);

export const gameDataResponseSchema = z.object({
  sources: z.object({
    igdb: igdbSourceSchema,
    metacritic: metacriticSourceSchema.default(SKIPPED),
    hltb: hltbSourceSchema.default(SKIPPED),
  }),
});

export type GameDataResponse = z.infer<typeof gameDataResponseSchema>;

export type GameDataErrorReason =
  'unauthorized' | 'invalid-id' | 'invalid-parameter';
