import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { z } from 'zod';
import { findDuplicate } from '@/domain/games/duplicate';
import type { GenreKey } from '@/domain/games/genres';
import type {
  BacklogStatus,
  NewGame,
  Ownership,
  SubscriptionService,
} from '@/domain/games/new-game';
import type { Release } from '@/domain/games/release';
import type { PlatformKey } from '@/domain/platforms/catalog';
import type { Database } from './database.types';
import { supabase } from './supabase';

/**
 * Games of the signed-in account (`games`, RLS: only its own). The whole
 * collection is read in one query and every screen derives from it
 * (architecture/TD-15); every write goes through a mutation hook here that
 * invalidates the collection.
 */

const rowSchema = z.object({
  id: z.string(),
  title: z.string(),
  platform: z.string(),
  igdb_id: z.number().nullable(),
  cover_url: z.string().nullable(),
  release_precision: z.enum(['day', 'month', 'quarter', 'year', 'tbd']),
  release_date: z.string().nullable(),
  ownership: z.enum(['DE_OLHO', 'COMPRADO', 'ASSINATURA', 'NAO_TENHO']),
  subscription_service: z
    .enum(['PS_PLUS', 'GAME_PASS', 'NSO', 'OUTRO'])
    .nullable(),
  subscription_service_name: z.string().nullable(),
  watch_year: z.number().nullable(),
  purchase_planned: z.boolean().nullable(),
  purchased_on: z.string().nullable(),
  backlog_status: z
    .enum(['NA_FILA', 'JOGANDO', 'ZERADO', 'ABANDONADO'])
    .nullable(),
  backlog_added_at: z.string().nullable(),
  category_genre: z.string().nullable(),
  account_category_id: z.string().nullable(),
  created_at: z.string(),
});

type GameRow = z.infer<typeof rowSchema>;

export interface Game {
  readonly id: string;
  readonly title: string;
  /** Catalog key; kept as stored even if the catalog no longer has it. */
  readonly platform: string;
  readonly igdbId: number | null;
  readonly coverUrl: string | null;
  readonly release: Release;
  readonly ownership: Ownership;
  readonly subscriptionService: SubscriptionService | null;
  readonly subscriptionServiceName: string | null;
  readonly watchYear: number | null;
  readonly purchasePlanned: boolean | null;
  readonly purchasedOn: string | null;
  readonly backlogStatus: BacklogStatus | null;
  readonly backlogAddedAt: string | null;
  readonly categoryGenre: string | null;
  readonly accountCategoryId: string | null;
  readonly createdAt: string;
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
    watchYear: row.watch_year,
    purchasePlanned: row.purchase_planned,
    purchasedOn: row.purchased_on,
    backlogStatus: row.backlog_status,
    backlogAddedAt: row.backlog_added_at,
    categoryGenre: row.category_genre,
    accountCategoryId: row.account_category_id,
    createdAt: row.created_at,
  };
}

const COLUMNS =
  'id, title, platform, igdb_id, cover_url, release_precision, release_date, ownership, subscription_service, subscription_service_name, watch_year, purchase_planned, purchased_on, backlog_status, backlog_added_at, category_genre, account_category_id, created_at';

const GAMES_KEY = ['games'] as const;

async function fetchGames(): Promise<Game[]> {
  const { data, error } = await supabase()
    .from('games')
    .select(COLUMNS)
    .order('created_at', { ascending: false });
  if (error !== null) throw error;
  return z.array(rowSchema).parse(data).map(toGame);
}

/**
 * The account's whole game collection, newest first (architecture/TD-15),
 * through `select`. Exported as `useGames()` by the first list screen (F07 to
 * F09); until then only `useGame` reads it (knip refuses unused exports).
 */
function useGames<T>(select: (games: Game[]) => T): UseQueryResult<T> {
  return useQuery({ queryKey: GAMES_KEY, queryFn: fetchGames, select });
}

/** One game of the collection, or `null` when the account has no game with that id. */
export function useGame(id: string): UseQueryResult<Game | null> {
  return useGames((games) => games.find((game) => game.id === id) ?? null);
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

function toInsert(game: NewGame, now: string): GameInsert {
  return {
    title: game.title,
    platform: game.platform,
    igdb_id: game.igdbId,
    cover_url: game.coverUrl,
    release_precision: game.release.precision,
    release_date: game.release.date,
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
  };
}

/**
 * Saves a game built by the domain (R7 to R10). Unless told to ignore it, a
 * duplicate on the same platform (R16) is returned instead of saving.
 */
export function useAddGame(): UseMutationResult<
  AddGameOutcome,
  Error,
  AddGameRequest
> {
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
    onSuccess: async (outcome) => {
      if (outcome.kind === 'saved') {
        await queryClient.invalidateQueries({ queryKey: GAMES_KEY });
      }
    },
  });
}
