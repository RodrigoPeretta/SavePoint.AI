import { z } from 'zod';

/**
 * Environment of the `/api` functions, read and validated once at module load
 * (guideline N5: `process.env` only here). Only the public (anon) key exists here:
 * no `/api` function holds an admin key (architecture/TD-13).
 */
const schema = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_ANON_KEY: z.string().min(1),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const names = parsed.error.issues.map((issue) => issue.path.join('.'));
  throw new Error(`Invalid /api environment: ${names.join(', ')}`, {
    cause: parsed.error,
  });
}

export const env = parsed.data;
