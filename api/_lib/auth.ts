import { z } from 'zod';
import type { Result } from '../../src/domain/result.js';
import { env } from './env.js';

const AUTH_TIMEOUT_MS = 5_000;

const userSchema = z.object({ id: z.string().min(1) });

/**
 * adicionar-jogo/TD-01: the caller must have a live session. The app sends
 * `Authorization: Bearer <access_token>`; the token is confirmed with
 * `GET /auth/v1/user` and the public key (no supabase-js in `api/`,
 * project-base/TD-05). Anything else (no header, refused token, Auth down)
 * is `unauthorized`.
 */
export async function requireUser(
  request: Request,
): Promise<Result<{ userId: string }, 'unauthorized'>> {
  const header = request.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  const token = match?.[1];
  if (token === undefined) return { ok: false, reason: 'unauthorized' };
  try {
    const response = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
      headers: {
        authorization: `Bearer ${token}`,
        apikey: env.SUPABASE_ANON_KEY,
      },
      signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
    });
    if (!response.ok) return { ok: false, reason: 'unauthorized' };
    const user = userSchema.safeParse(await response.json());
    if (!user.success) return { ok: false, reason: 'unauthorized' };
    return { ok: true, value: { userId: user.data.id } };
  } catch (error) {
    console.warn('auth: /auth/v1/user unreachable', error);
    return { ok: false, reason: 'unauthorized' };
  }
}
