import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { z } from 'zod';
import type { BacklogPatch } from '@/domain/games/backlog';
import type { CompletionInput } from '@/domain/games/completion';
import { findDuplicate } from '@/domain/games/duplicate';
import type { GameEdit } from '@/domain/games/edit-game';
import type {
  Completion,
  GameState,
  ReleaseHistoryEntry,
} from '@/domain/games/game';
import type { GenreKey } from '@/domain/games/genres';
import type { IgdbLinkPatch } from '@/domain/games/link-igdb';
import {
  LOCKABLE_FIELDS,
  unlock,
  type LockableField,
} from '@/domain/games/locks';
import type { NewGame } from '@/domain/games/new-game';
import type { OwnershipPatch } from '@/domain/games/ownership';
import type { Release } from '@/domain/games/release';
import type { PlatformKey } from '@/domain/platforms/catalog';
import type { Database } from './database.types';
import { supabase } from './supabase';

/**
 * Games of the signed-in account (`games`, RLS: only its own), with their
 * completions (detalhe-jogo/TD-03) and their release history embedded; the
 * database writes the history on every release change (R13, detalhe-jogo/TD-01)
 * and the app only reads it. The whole collection is read in one query and
 * every screen derives from it (architecture/TD-15); every write goes through
 * a mutation hook that invalidates the collection.
 */

const completionRowSchema = z.object({
  id: z.string(),
  completed_month: z.string(),
  rating: z.number().nullable(),
  comment: z.string().nullable(),
  created_at: z.string(),
});

const precisionSchema = z.enum(['day', 'month', 'quarter', 'year', 'tbd']);

const historyRowSchema = z.object({
  id: z.string(),
  release_precision: precisionSchema,
  release_date: z.string().nullable(),
  recorded_at: z.string(),
  counts_as_delay: z.boolean(),
});

const rowSchema = z.object({
  id: z.string(),
  title: z.string(),
  platform: z.string(),
  igdb_id: z.number().nullable(),
  cover_url: z.string().nullable(),
  release_precision: precisionSchema,
  release_date: z.string().nullable(),
  ownership: z.enum(['DE_OLHO', 'COMPRADO', 'ASSINATURA', 'NAO_TENHO']),
  subscription_service: z
    .enum(['PS_PLUS', 'GAME_PASS', 'NSO', 'OUTRO'])
    .nullable(),
  subscription_service_name: z.string().nullable(),
  subscription_ends_on: z.string().nullable(),
  watch_year: z.number().nullable(),
  purchase_planned: z.boolean().nullable(),
  purchased_on: z.string().nullable(),
  backlog_status: z
    .enum(['NA_FILA', 'JOGANDO', 'ZERADO', 'ABANDONADO'])
    .nullable(),
  backlog_added_at: z.string().nullable(),
  category_genre: z.string().nullable(),
  account_category_id: z.string().nullable(),
  locked_fields: z.array(z.enum(LOCKABLE_FIELDS)),
  started_on: z.string().nullable(),
  abandoned_month: z.string().nullable(),
  pre_completion_status: z
    .enum(['FORA', 'NA_FILA', 'JOGANDO', 'ABANDONADO'])
    .nullable(),
  game_completions: z.array(completionRowSchema),
  refreshed_at: z.string().nullable(),
  failed_sources: z.array(z.string()),
  release_origin: z.string().nullable(),
  critic_score: z.number().nullable(),
  critic_score_origin: z.enum(['platform', 'overall']).nullable(),
  metacritic_slug: z.string().nullable(),
  playtime_main: z.number().nullable(),
  playtime_main_extra: z.number().nullable(),
  playtime_origin: z.enum(['hltb', 'igdb']).nullable(),
  hltb_id: z.number().nullable(),
  release_history: z.array(historyRowSchema),
  created_at: z.string(),
});

type GameRow = z.infer<typeof rowSchema>;

/** A game of the collection (the domain's `GameState`, spec 4.3). */
export type Game = GameState;

/** Newest first; two completions of the same instant by id, newest id first. */
function newestFirst(a: Completion, b: Completion): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
  return a.id < b.id ? 1 : -1;
}

/** Oldest first; two entries of the same instant by id. */
function oldestFirst(a: ReleaseHistoryEntry, b: ReleaseHistoryEntry): number {
  if (a.recordedAt !== b.recordedAt)
    return a.recordedAt < b.recordedAt ? -1 : 1;
  return a.id < b.id ? -1 : 1;
}

function toGame(row: GameRow): Game {
  return {
    id: row.id,
    title: row.title,
    platform: row.platform,
    igdbId: row.igdb_id,
    coverUrl: row.cover_url,
    release: { precision: row.release_precision, date: row.release_date },
    ownership: row.ownership,
    subscriptionService: row.subscription_service,
    subscriptionServiceName: row.subscription_service_name,
    subscriptionEndsOn: row.subscription_ends_on,
    watchYear: row.watch_year,
    purchasePlanned: row.purchase_planned,
    purchasedOn: row.purchased_on,
    backlogStatus: row.backlog_status,
    backlogAddedAt: row.backlog_added_at,
    categoryGenre: row.category_genre,
    accountCategoryId: row.account_category_id,
    lockedFields: row.locked_fields,
    startedOn: row.started_on,
    abandonedMonth: row.abandoned_month,
    preCompletionStatus: row.pre_completion_status,
    completions: row.game_completions
      .map((completion) => ({
        id: completion.id,
        completedMonth: completion.completed_month,
        rating: completion.rating,
        comment: completion.comment,
        createdAt: completion.created_at,
      }))
      .toSorted(newestFirst),
    refreshedAt: row.refreshed_at,
    failedSources: row.failed_sources,
    releaseOrigin: row.release_origin,
    criticScore: row.critic_score,
    criticScoreOrigin: row.critic_score_origin,
    metacriticSlug: row.metacritic_slug,
    playtimeMain: row.playtime_main,
    playtimeMainExtra: row.playtime_main_extra,
    playtimeOrigin: row.playtime_origin,
    hltbId: row.hltb_id,
    releaseHistory: row.release_history
      .map((entry) => ({
        id: entry.id,
        release: {
          precision: entry.release_precision,
          date: entry.release_date,
        },
        recordedAt: entry.recorded_at,
        countsAsDelay: entry.counts_as_delay,
      }))
      .toSorted(oldestFirst),
    createdAt: row.created_at,
  };
}

const COLUMNS =
  'id, title, platform, igdb_id, cover_url, release_precision, release_date, ownership, subscription_service, subscription_service_name, subscription_ends_on, watch_year, purchase_planned, purchased_on, backlog_status, backlog_added_at, category_genre, account_category_id, locked_fields, started_on, abandoned_month, pre_completion_status, game_completions(id, completed_month, rating, comment, created_at), refreshed_at, failed_sources, release_origin, critic_score, critic_score_origin, metacritic_slug, playtime_main, playtime_main_extra, playtime_origin, hltb_id, release_history(id, release_precision, release_date, recorded_at, counts_as_delay), created_at';

/** Query key of the collection: every write of a game invalidates it. */
export const GAMES_KEY = ['games'] as const;

/** Every game of the account as stored right now, newest first. */
export async function fetchGames(): Promise<Game[]> {
  const { data, error } = await supabase()
    .from('games')
    .select(COLUMNS)
    .order('created_at', { ascending: false });
  if (error !== null) throw error;
  return z.array(rowSchema).parse(data).map(toGame);
}

/**
 * The account's whole game collection, newest first (architecture/TD-15),
 * through `select`: every list screen derives from it.
 */
export function useGames<T>(select: (games: Game[]) => T): UseQueryResult<T> {
  return useQuery({ queryKey: GAMES_KEY, queryFn: fetchGames, select });
}

/** One game of the collection, or `null` when the account has no game with that id. */
export function useGame(id: string): UseQueryResult<Game | null> {
  return useGames((games) => games.find((game) => game.id === id) ?? null);
}

const versionedRowSchema = rowSchema.extend({ updated_at: z.string() });

/** One game as stored right now with its version (`updated_at`), or `null` when it is gone. */
export async function readGame(
  id: string,
): Promise<{ readonly game: Game; readonly updatedAt: string } | null> {
  const { data, error } = await supabase()
    .from('games')
    .select(`${COLUMNS}, updated_at`)
    .eq('id', id)
    .maybeSingle();
  if (error !== null) throw error;
  if (data === null) return null;
  const row = versionedRowSchema.parse(data);
  return { game: toGame(row), updatedAt: row.updated_at };
}

export interface AddGameRequest {
  readonly game: NewGame;
  /** "Cadastrar mesmo assim": save even with a duplicate (R16, S13). */
  readonly ignoreDuplicate: boolean;
}

export interface DuplicateGame {
  readonly id: string;
  readonly title: string;
  readonly platform: PlatformKey;
}

export type AddGameOutcome =
  | { readonly kind: 'saved'; readonly id: string }
  | { readonly kind: 'duplicate'; readonly existing: DuplicateGame };

const duplicateRowSchema = z.object({
  id: z.string(),
  title: z.string(),
  igdb_id: z.number().nullable(),
});

/**
 * R16, S12: the games of the platform read from the database right now,
 * newest first, so the duplicate is the most recent one.
 */
async function findSavedDuplicate(
  game: NewGame,
): Promise<DuplicateGame | null> {
  const { data, error } = await supabase()
    .from('games')
    .select('id, title, igdb_id')
    .eq('platform', game.platform)
    .order('created_at', { ascending: false });
  if (error !== null) throw error;
  const saved = z
    .array(duplicateRowSchema)
    .parse(data)
    .map((row) => ({
      id: row.id,
      title: row.title,
      platform: game.platform,
      igdbId: row.igdb_id,
    }));
  const found = findDuplicate(game, saved);
  return found === null
    ? null
    : { id: found.id, title: found.title, platform: game.platform };
}

type GameInsert = Database['public']['Tables']['games']['Insert'];
type GameUpdate = Database['public']['Tables']['games']['Update'];

function toInsert(game: NewGame, now: string): GameInsert {
  return {
    title: game.title,
    platform: game.platform,
    igdb_id: game.igdbId,
    cover_url: game.coverUrl,
    release_precision: game.release.precision,
    release_date: game.release.date,
    release_origin: game.releaseOrigin,
    release_counts_as_delay: true,
    ownership: game.ownership,
    subscription_service: game.subscriptionService,
    subscription_service_name: game.subscriptionServiceName,
    watch_year: game.watchYear,
    purchase_planned: game.purchasePlanned,
    purchased_on: game.purchasedOn,
    backlog_status: game.backlogStatus,
    // Entered the queue now (spec 4.3): an instant, in UTC (G8).
    backlog_added_at: game.backlogStatus === 'NA_FILA' ? now : null,
    category_genre: game.categoryGenre satisfies GenreKey | null,
    account_category_id: game.accountCategoryId,
    locked_fields: [...game.lockedFields],
  };
}

/**
 * Saves a game built by the domain (R7 to R10). Unless told to ignore it, a
 * duplicate on the same platform (R16) is returned instead of saving. `onSaved`
 * runs even if the screen that saved is gone by then.
 */
export function useAddGame(
  onSaved: (id: string, game: NewGame) => void,
): UseMutationResult<AddGameOutcome, Error, AddGameRequest> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ game, ignoreDuplicate }: AddGameRequest) => {
      if (!ignoreDuplicate) {
        const existing = await findSavedDuplicate(game);
        if (existing !== null) return { kind: 'duplicate', existing } as const;
      }
      const { data, error } = await supabase()
        .from('games')
        .insert(toInsert(game, new Date().toISOString()))
        .select('id')
        .single();
      if (error !== null) throw error;
      return { kind: 'saved', id: z.string().parse(data.id) } as const;
    },
    onSuccess: async (outcome, { game }) => {
      if (outcome.kind === 'saved') {
        onSaved(outcome.id, game);
        await queryClient.invalidateQueries({ queryKey: GAMES_KEY });
      }
    },
  });
}

/** Any set of game fields a detail write changes (camelCase, as the domain returns them). */
type GameFields = Partial<{
  title: string;
  platform: string;
  igdbId: number;
  coverUrl: string | null;
  release: Release;
  releaseOrigin: string | null;
  releaseCountsAsDelay: boolean;
  categoryGenre: string | null;
  accountCategoryId: string | null;
  lockedFields: readonly LockableField[];
  startedOn: string | null;
  abandonedMonth: string | null;
  preCompletionStatus: GameState['preCompletionStatus'];
  backlogStatus: GameState['backlogStatus'];
  backlogAddedAt: string | null;
  ownership: GameState['ownership'];
  watchYear: number | null;
  purchasePlanned: boolean | null;
  purchasedOn: string | null;
  subscriptionService: GameState['subscriptionService'];
  subscriptionServiceName: string | null;
  subscriptionEndsOn: string | null;
  refreshedAt: string;
  failedSources: readonly string[];
  criticScore: number | null;
  criticScoreOrigin: GameState['criticScoreOrigin'];
  metacriticSlug: string | null;
  playtimeMain: number | null;
  playtimeMainExtra: number | null;
  playtimeOrigin: GameState['playtimeOrigin'];
  hltbId: number | null;
}>;

const COLUMN_OF = {
  title: 'title',
  platform: 'platform',
  igdbId: 'igdb_id',
  coverUrl: 'cover_url',
  releaseOrigin: 'release_origin',
  releaseCountsAsDelay: 'release_counts_as_delay',
  categoryGenre: 'category_genre',
  accountCategoryId: 'account_category_id',
  startedOn: 'started_on',
  abandonedMonth: 'abandoned_month',
  preCompletionStatus: 'pre_completion_status',
  backlogStatus: 'backlog_status',
  backlogAddedAt: 'backlog_added_at',
  ownership: 'ownership',
  watchYear: 'watch_year',
  purchasePlanned: 'purchase_planned',
  purchasedOn: 'purchased_on',
  subscriptionService: 'subscription_service',
  subscriptionServiceName: 'subscription_service_name',
  subscriptionEndsOn: 'subscription_ends_on',
  refreshedAt: 'refreshed_at',
  failedSources: 'failed_sources',
  criticScore: 'critic_score',
  criticScoreOrigin: 'critic_score_origin',
  metacriticSlug: 'metacritic_slug',
  playtimeMain: 'playtime_main',
  playtimeMainExtra: 'playtime_main_extra',
  playtimeOrigin: 'playtime_origin',
  hltbId: 'hltb_id',
} as const satisfies Record<
  Exclude<keyof GameFields, 'release' | 'lockedFields'>,
  keyof GameUpdate
>;

/** The `games` columns of a set of fields; fields absent from it stay as they are. */
function toUpdate(fields: Readonly<GameFields>): GameUpdate {
  const update: Record<string, unknown> = {};
  for (const [key, column] of Object.entries(COLUMN_OF)) {
    const value: unknown = fields[key as keyof typeof COLUMN_OF];
    if (value !== undefined) update[column] = value;
  }
  if (fields.release !== undefined) {
    update.release_precision = fields.release.precision;
    update.release_date = fields.release.date;
  }
  if (fields.lockedFields !== undefined) {
    update.locked_fields = [...fields.lockedFields];
  }
  return { ...update, updated_at: new Date().toISOString() };
}

async function updateGame(id: string, fields: GameFields): Promise<void> {
  const { error } = await supabase()
    .from('games')
    .update(toUpdate(fields))
    .eq('id', id);
  if (error !== null) throw error;
}

/**
 * Writes the fields only if the game is still at the version read (S9);
 * `false` when it changed or is gone, and then nothing is written.
 */
export async function writeGameIfUnchanged(
  id: string,
  updatedAt: string,
  fields: GameFields,
): Promise<boolean> {
  const { data, error } = await supabase()
    .from('games')
    .update(toUpdate(fields))
    .eq('id', id)
    .eq('updated_at', updatedAt)
    .select('id');
  if (error !== null) throw error;
  return data.length > 0;
}

/** A mutation that writes and then reads the collection again. */
function useGamesMutation<V>(
  write: (variables: V) => Promise<void>,
  onWritten?: (variables: V) => void,
): UseMutationResult<void, Error, V> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: async (_result, variables) => {
      onWritten?.(variables);
      await queryClient.invalidateQueries({ queryKey: GAMES_KEY });
    },
  });
}

interface EditRequest {
  readonly id: string;
  readonly edit: GameEdit;
  /** The score or the time may come from elsewhere now (F06 S15). */
  readonly refresh: boolean;
}

/**
 * S4: saves the "Editar" form as validated by the domain (locks included, R17).
 * `onSaved` runs even if the form is closed by then.
 */
export function useUpdateGame(
  onSaved: (request: EditRequest) => void,
): UseMutationResult<void, Error, EditRequest> {
  return useGamesMutation(
    async ({ id, edit }: EditRequest) => updateGame(id, edit),
    onSaved,
  );
}

/** S6, R17: removes the lock of one field; the value stays. */
export function useUnlockField(): UseMutationResult<
  void,
  Error,
  { readonly game: Game; readonly field: LockableField }
> {
  return useGamesMutation(async ({ game, field }) =>
    updateGame(game.id, { lockedFields: unlock(game.lockedFields, field) }),
  );
}

interface LinkRequest {
  readonly id: string;
  readonly patch: IgdbLinkPatch;
}

/**
 * S7, R18: links the game to an IGDB result. `onLinked` runs even if the
 * dialog is closed by then.
 */
export function useLinkIgdb(
  onLinked: (request: LinkRequest) => void,
): UseMutationResult<void, Error, LinkRequest> {
  return useGamesMutation(
    async ({ id, patch }: LinkRequest) => updateGame(id, patch),
    onLinked,
  );
}

/** S8, R23: writes the new ownership. */
export function useChangeOwnership(): UseMutationResult<
  void,
  Error,
  { readonly id: string; readonly patch: OwnershipPatch }
> {
  return useGamesMutation(async ({ id, patch }) => updateGame(id, patch));
}

/** S9, R19, R22: writes a backlog action other than Zerei and Desfazer Zerei. */
export function useBacklogAction(): UseMutationResult<
  void,
  Error,
  { readonly id: string; readonly patch: BacklogPatch }
> {
  return useGamesMutation(async ({ id, patch }) => updateGame(id, patch));
}

type CompleteArgs = Database['public']['Functions']['complete_game']['Args'];

/**
 * The generated types mark every argument as non-null, but `complete_game`
 * takes null for "no rating" and "no comment" (R20). Keyed by the generated
 * type, so a renamed or added SQL parameter still breaks `tsc`.
 */
type NullableArgs<T> = { readonly [K in keyof T]: T[K] | null };

/** R20: Zerei through `complete_game` (completion and status together, TD-03). */
export function useCompleteGame(): UseMutationResult<
  void,
  Error,
  { readonly id: string; readonly completion: CompletionInput }
> {
  return useGamesMutation(async ({ id, completion }) => {
    const args: NullableArgs<CompleteArgs> = {
      p_game_id: id,
      p_month: completion.month,
      p_rating: completion.rating,
      p_comment: completion.comment,
    };
    const { error } = await supabase().rpc(
      'complete_game',
      args as CompleteArgs,
    );
    if (error !== null) throw error;
  });
}

/** R21: Desfazer Zerei through `undo_completion`. */
export function useUndoCompletion(): UseMutationResult<void, Error, string> {
  return useGamesMutation(async (id) => {
    const { error } = await supabase().rpc('undo_completion', {
      p_game_id: id,
    });
    if (error !== null) throw error;
  });
}

/** S2: saves the edit of one completion (same rules as Zerei, R20). */
export function useUpdateCompletion(): UseMutationResult<
  void,
  Error,
  { readonly id: string; readonly completion: CompletionInput }
> {
  return useGamesMutation(async ({ id, completion }) => {
    const { error } = await supabase()
      .from('game_completions')
      .update({
        completed_month: completion.month,
        rating: completion.rating,
        comment: completion.comment,
      })
      .eq('id', id);
    if (error !== null) throw error;
  });
}

/** R24: deletes the game; the database takes its history and completions with it. */
export function useDeleteGame(): UseMutationResult<void, Error, string> {
  return useGamesMutation(async (id) => {
    const { error } = await supabase().from('games').delete().eq('id', id);
    if (error !== null) throw error;
  });
}
