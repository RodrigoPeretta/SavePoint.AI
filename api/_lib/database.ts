/** Result of `public.health()` as the Supabase client returns it. */
interface HealthResult {
  data: unknown;
  error: { message: string } | null;
}

/** Calls `public.health()` with the given abort signal (built by the function file). */
export type HealthCall = (signal: AbortSignal) => PromiseLike<HealthResult>;

const DB_TIMEOUT_MS = 5_000;

/**
 * True when `public.health()` answers 'ok'; any error or timeout means the database
 * is down. The Supabase client stays in the function files (`api/health.ts`,
 * `api/keepalive.ts`): only they may import supabase-js (project-base/TD-05, S11).
 */
export async function databaseIsUp(callHealth: HealthCall): Promise<boolean> {
  try {
    const response = await callHealth(AbortSignal.timeout(DB_TIMEOUT_MS));
    if (response.error !== null) {
      console.warn('database: public.health() failed', response.error.message);
      return false;
    }
    return response.data === 'ok';
  } catch (error) {
    console.warn('database: unreachable', error);
    return false;
  }
}
