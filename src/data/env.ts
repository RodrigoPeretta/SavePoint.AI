import { z } from 'zod';

/**
 * Browser environment, read once and validated at load (guideline: `import.meta.env`
 * only here). Values come from `.env.local`, written by `npm run env:start`.
 */
const schema = z.object({
  VITE_SUPABASE_URL: z.url(),
  VITE_SUPABASE_ANON_KEY: z.string().min(1),
});

type AppEnv = z.infer<typeof schema>;

let cached: AppEnv | undefined;

/** Validated browser env; throws with the variable name when one is missing. */
export function appEnv(): AppEnv {
  cached ??= schema.parse(import.meta.env);
  return cached;
}
