import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { z } from 'zod';
import { ApiError, apiGet } from './api-client';

const healthSchema = z.object({
  app: z.literal('ok'),
  db: z.enum(['ok', 'down']),
});

export type Health = z.infer<typeof healthSchema>;

/**
 * App and database health from `GET /api/health`. A 503 still carries a valid body
 * (`{ app: 'ok', db: 'down' }`), so it resolves as data; anything else is an error.
 */
async function fetchHealth(signal: AbortSignal): Promise<Health> {
  try {
    return healthSchema.parse(await apiGet('health', { signal }));
  } catch (error) {
    if (error instanceof ApiError && error.status === 503) {
      return healthSchema.parse(error.body);
    }
    throw error;
  }
}

export function useHealth(): UseQueryResult<Health> {
  return useQuery({
    queryKey: ['health'],
    queryFn: async ({ signal }) => fetchHealth(signal),
  });
}
