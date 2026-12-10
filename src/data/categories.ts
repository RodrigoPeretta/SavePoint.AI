import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { z } from 'zod';
import { categoryNameKey } from '@/domain/games/category';
import { supabase } from './supabase';

/**
 * Categories the account created (`account_categories`, RLS: only its own;
 * adicionar-jogo/TD-02). The translated genres live in the domain catalog.
 */

const rowSchema = z.object({ id: z.string(), name: z.string() });

export interface AccountCategory {
  readonly id: string;
  readonly name: string;
}

const CATEGORIES_KEY = ['account-categories'] as const;

async function fetchCategories(): Promise<AccountCategory[]> {
  const { data, error } = await supabase()
    .from('account_categories')
    .select('id, name')
    .order('created_at', { ascending: true });
  if (error !== null) throw error;
  return z.array(rowSchema).parse(data);
}

/** Every category the account created. */
export function useCategories(): UseQueryResult<AccountCategory[]> {
  return useQuery({ queryKey: CATEGORIES_KEY, queryFn: fetchCategories });
}

/**
 * Creates a category with a name already checked by the domain (R12); the
 * database refuses a repeated `name_key` too. Resolves to the new category.
 */
export function useCreateCategory(): UseMutationResult<
  AccountCategory,
  Error,
  string
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      const { data, error } = await supabase()
        .from('account_categories')
        .insert({ name, name_key: categoryNameKey(name) })
        .select('id, name')
        .single();
      if (error !== null) throw error;
      return rowSchema.parse(data);
    },
    onSuccess: async (created) => {
      queryClient.setQueryData<AccountCategory[]>(CATEGORIES_KEY, (current) => [
        ...(current ?? []),
        created,
      ]);
      await queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY });
    },
  });
}
