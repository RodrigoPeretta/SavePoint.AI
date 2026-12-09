import { z } from 'zod';

/**
 * Browser environment, read once and validated at load (guideline: `import.meta.env`
 * only here). Values come from `.env.local`, written by `npm run env:start`.
 */
const schema = z.object({
  VITE_SUPABASE_URL: z.url(),
  VITE_SUPABASE_ANON_KEY: z.string().min(1),
  /** `'true'` shows the local e-mail and password form (login-acesso/TD-02). */
  VITE_LOCAL_PASSWORD_LOGIN: z.string().optional(),
});

type AppEnv = z.infer<typeof schema>;

let cached: AppEnv | undefined;

/** Validated browser env; throws with the variable name when one is missing. */
export function appEnv(): AppEnv {
  cached ??= schema.parse(import.meta.env);
  return cached;
}

/**
 * Whether the entry screen offers the e-mail and password form (F01 S10). Only the
 * local environment sets the variable; it is never defined in Vercel, and the
 * cloud has the e-mail provider turned off anyway.
 */
export function localPasswordLoginEnabled(): boolean {
  return appEnv().VITE_LOCAL_PASSWORD_LOGIN === 'true';
}
