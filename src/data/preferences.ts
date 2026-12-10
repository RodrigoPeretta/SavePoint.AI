import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { z } from 'zod';
import type { PlatformKey } from '@/domain/platforms/catalog';
import { resolveMyPlatforms } from '@/domain/platforms/my-platforms';
import type { Database } from './database.types';
import { supabase } from './supabase';

/**
 * Preferences of the signed-in account (`account_preferences`, one row per
 * account, RLS: only its own). Read and written straight through supabase-js
 * (architecture/TD-04); pages use these hooks and never call `supabase`.
 */

const rowSchema = z.object({
  my_platforms: z.array(z.string()).nullable(),
  sound_enabled: z.boolean(),
});

export interface Preferences {
  /** Stored keys of Minhas plataformas; `null` = never chose (default, R4). */
  myPlatforms: readonly string[] | null;
  soundEnabled: boolean;
}

/** An account without a row: default platforms and sound off (R4). */
const NO_ROW: Preferences = { myPlatforms: null, soundEnabled: false };

const PREFERENCES_KEY = ['account-preferences'] as const;

async function fetchPreferences(): Promise<Preferences> {
  const { data, error } = await supabase()
    .from('account_preferences')
    .select('my_platforms, sound_enabled')
    .maybeSingle();
  if (error !== null) throw error;
  if (data === null) return NO_ROW;
  const row = rowSchema.parse(data);
  return { myPlatforms: row.my_platforms, soundEnabled: row.sound_enabled };
}

/** The account's preferences, or the defaults when it has no row yet. */
export function usePreferences(): UseQueryResult<Preferences> {
  return useQuery({ queryKey: PREFERENCES_KEY, queryFn: fetchPreferences });
}

/**
 * Minhas plataformas resolved for use: default when never chosen, unknown keys
 * ignored, catalog order. What F03 and the list filters read.
 */
export function useMyPlatforms(): UseQueryResult<PlatformKey[]> {
  return useQuery({
    queryKey: PREFERENCES_KEY,
    queryFn: fetchPreferences,
    select: (preferences) => resolveMyPlatforms(preferences.myPlatforms),
  });
}

type PreferencesPatch = Pick<
  Database['public']['Tables']['account_preferences']['Insert'],
  'my_platforms' | 'sound_enabled'
>;

/** Upserts only the given column of the account's row (user_id defaults to auth.uid()). */
async function savePreferences(patch: PreferencesPatch): Promise<void> {
  const { error } = await supabase()
    .from('account_preferences')
    .upsert(patch, { onConflict: 'user_id' });
  if (error !== null) throw error;
}

function useSavePreferences<T>(
  toPatch: (value: T) => PreferencesPatch,
  apply: (current: Preferences, value: T) => Preferences,
): UseMutationResult<void, Error, T> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (value: T) => savePreferences(toPatch(value)),
    onSuccess: async (_result, value) => {
      queryClient.setQueryData<Preferences>(PREFERENCES_KEY, (current) =>
        apply(current ?? NO_ROW, value),
      );
      await queryClient.invalidateQueries({ queryKey: PREFERENCES_KEY });
    },
  });
}

/** Saves Minhas plataformas (already checked by the domain: never empty, R6). */
export function useSetMyPlatforms(): UseMutationResult<
  void,
  Error,
  PlatformKey[]
> {
  return useSavePreferences<PlatformKey[]>(
    (platforms) => ({ my_platforms: platforms }),
    (current, platforms) => ({ ...current, myPlatforms: platforms }),
  );
}

/** Saves the sound preference (S14). */
export function useSetSound(): UseMutationResult<void, Error, boolean> {
  return useSavePreferences<boolean>(
    (enabled) => ({ sound_enabled: enabled }),
    (current, enabled) => ({ ...current, soundEnabled: enabled }),
  );
}
