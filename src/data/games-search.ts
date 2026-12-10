import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import {
  QUERY_MIN,
  gameSearchResponseSchema,
  type GameSearchResult,
} from '@shared/games-search';
import type { PlatformKey } from '@/domain/platforms/catalog';
import { apiGet } from './api-client';
import { supabase } from './supabase';

/** The access token of the current session (renewed by supabase-js when needed). */
async function sessionToken(): Promise<string> {
  const { data, error } = await supabase().auth.getSession();
  if (error !== null) throw error;
  if (data.session === null) throw new Error('no session');
  return data.session.access_token;
}

async function fetchSearch(
  text: string,
  platform: PlatformKey | null,
  signal: AbortSignal,
): Promise<GameSearchResult[]> {
  const params = new URLSearchParams({ q: text });
  if (platform !== null) params.set('platform', platform);
  const body = await apiGet(`games-search?${params.toString()}`, {
    signal,
    token: await sessionToken(),
  });
  return gameSearchResponseSchema.parse(body).results;
}

/**
 * IGDB search through `GET /api/games-search` (F03 S5, S17). Off below 2
 * letters (after trimming). Any failure (503 source-down included) is the
 * error state; it is not retried, so the page can offer "Cadastrar sem IGDB"
 * at once.
 */
export function useGameSearch(
  text: string,
  platform: PlatformKey | null,
): UseQueryResult<GameSearchResult[]> {
  const query = text.trim();
  return useQuery({
    queryKey: ['games-search', query, platform],
    queryFn: async ({ signal }) => fetchSearch(query, platform, signal),
    enabled: query.length >= QUERY_MIN,
    retry: false,
    staleTime: 5 * 60_000,
  });
}
