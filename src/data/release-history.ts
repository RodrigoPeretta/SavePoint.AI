import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { z } from 'zod';
import type { Release } from '@/domain/games/release';
import { supabase } from './supabase';

/**
 * Release history of one game (`release_history`, RLS: only its own),
 * written by the database on every release change (R13, detalhe-jogo/TD-01);
 * the app only reads it. Its own query because no list uses it
 * (architecture/TD-15 exception, spec 4.6). The key starts with `['games']`,
 * so every write that invalidates the collection refreshes it too.
 */

const entrySchema = z.object({
  id: z.string(),
  release_precision: z.enum(['day', 'month', 'quarter', 'year', 'tbd']),
  release_date: z.string().nullable(),
  recorded_at: z.string(),
});

export interface ReleaseHistoryEntry {
  readonly id: string;
  readonly release: Release;
  /** Instant the entry was recorded (UTC, ISO). */
  readonly recordedAt: string;
}

async function fetchHistory(gameId: string): Promise<ReleaseHistoryEntry[]> {
  const { data, error } = await supabase()
    .from('release_history')
    .select('id, release_precision, release_date, recorded_at')
    .eq('game_id', gameId)
    .order('recorded_at', { ascending: true })
    .order('id', { ascending: true });
  if (error !== null) throw error;
  return z
    .array(entrySchema)
    .parse(data)
    .map((row) => ({
      id: row.id,
      release: { precision: row.release_precision, date: row.release_date },
      recordedAt: row.recorded_at,
    }));
}

/** S3: the entries of a game, oldest first. */
export function useReleaseHistory(
  gameId: string,
): UseQueryResult<ReleaseHistoryEntry[]> {
  return useQuery({
    queryKey: ['games', gameId, 'release-history'],
    queryFn: async () => fetchHistory(gameId),
  });
}
