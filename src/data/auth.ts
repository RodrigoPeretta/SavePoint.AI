import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { useMutation, type UseMutationResult } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { z } from 'zod';
import { SESSION_STORAGE_KEY, supabase } from './supabase';

/**
 * The app's only door to Supabase Auth (F01). Pages use these hooks and never
 * call `supabase` directly (guideline).
 */

/**
 * State of the session:
 * - `restoring`: the stored session is being read or renewed (shows "Carregando…");
 * - `signed-out`: no session (first visit or after "Sair");
 * - `expired`: there was a stored session and the server refused to renew it,
 *   without the user clicking "Sair" (F01 S13). A renewal that fails for lack of
 *   network is not a refusal (F02 S17): the session goes on and is renewed when
 *   the connection comes back;
 * - `signed-in`: a valid session.
 */
export type SessionState =
  | { status: 'restoring' }
  | { status: 'signed-out' }
  | { status: 'expired' }
  | { status: 'signed-in'; session: Session };

const RESTORING: SessionState = { status: 'restoring' };
const SIGNED_OUT: SessionState = { status: 'signed-out' };
const EXPIRED: SessionState = { status: 'expired' };

let current: SessionState = RESTORING;
let started = false;
/** True between the user clicking "Sair" and the SIGNED_OUT event. */
let userSigningOut = false;
const listeners = new Set<() => void>();

function setState(next: SessionState): void {
  current = next;
  for (const listener of listeners) listener();
}

function readStoredSession(): string | null {
  try {
    return window.localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Shape of the session supabase-js keeps in storage (only what the app relies on). */
const storedSessionSchema = z.looseObject({
  access_token: z.string(),
  refresh_token: z.string(),
  token_type: z.string(),
  expires_in: z.number(),
  user: z.looseObject({ id: z.string() }),
});

/**
 * The session still in storage after a renewal failed. supabase-js removes it
 * when the server refuses the renewal and keeps it when the failure is a
 * network one (offline), so a session still there means "no connection", not
 * "expired" (S17).
 */
function sessionKeptOffline(): Session | null {
  const raw = readStoredSession();
  if (raw === null) return null;
  try {
    const parsed = storedSessionSchema.safeParse(JSON.parse(raw));
    return parsed.success ? (parsed.data as unknown as Session) : null;
  } catch {
    return null;
  }
}

/** Starts listening to Supabase Auth once, on the first subscriber. */
function start(): void {
  if (started) return;
  started = true;
  // Read before the client restores (and possibly removes) the stored session.
  const hadStoredSession = readStoredSession() !== null;
  supabase().auth.onAuthStateChange(
    (event: AuthChangeEvent, session: Session | null) => {
      if (session !== null) {
        setState({ status: 'signed-in', session });
        return;
      }
      if (event === 'INITIAL_SESSION') {
        if (current.status !== 'restoring') return;
        // Renewal failed for lack of network: the session goes on (S17).
        const kept = hadStoredSession ? sessionKeptOffline() : null;
        if (kept !== null) {
          setState({ status: 'signed-in', session: kept });
          return;
        }
        // A stored session the server refused to renew has expired.
        setState(hadStoredSession ? EXPIRED : SIGNED_OUT);
        return;
      }
      if (event === 'SIGNED_OUT') {
        setState(userSigningOut ? SIGNED_OUT : EXPIRED);
        userSigningOut = false;
      }
    },
  );
  // Back online: try the renewal now instead of waiting for the next tick of
  // the auto refresh (S17). A renewed session arrives as TOKEN_REFRESHED.
  window.addEventListener('online', () => {
    void supabase().auth.getSession();
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
  };
}

function snapshot(): SessionState {
  return current;
}

/** Current session state, shared by every component (S7, S12, S13). */
export function useSessionState(): SessionState {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** Name and photo of the account, for display only (layout-visual/TD-02). */
export interface Account {
  name: string;
  /** An `https:` link, or `null` when there is no photo to show. */
  photoUrl: string | null;
}

/** A text of the session, or `null` when absent, blank or of another type. */
const sessionText = z.string().trim().min(1).nullable().catch(null);
const sessionPhoto = z
  .url({ protocol: /^https$/ })
  .nullable()
  .catch(null);

/**
 * What the app reads of the session's user. `user_metadata` can be edited by the
 * account itself, so it is never used for permission, and anything unexpected in
 * it becomes `null` instead of an error (S11).
 */
const accountSchema = z.object({
  email: sessionText,
  user_metadata: z
    .object({
      full_name: sessionText,
      name: sessionText,
      avatar_url: sessionPhoto,
      picture: sessionPhoto,
    })
    .nullable()
    .catch(null),
});

/** Name and photo out of the session's user (S9, S10). */
export function readAccount(user: unknown): Account {
  const parsed = accountSchema.safeParse(user);
  const metadata = parsed.data?.user_metadata;
  return {
    name:
      metadata?.full_name ??
      metadata?.name ??
      parsed.data?.email?.split('@')[0] ??
      'Conta',
    photoUrl: metadata?.avatar_url ?? metadata?.picture ?? null,
  };
}

/** The account of the current session. */
export function useAccount(): Account {
  const session = useSessionState();
  return readAccount(
    session.status === 'signed-in' ? session.session.user : null,
  );
}

/** Starts the Google OAuth (PKCE), coming back to the app's origin (S8). */
export function useGoogleSignIn(): UseMutationResult<void, Error, void> {
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase().auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (error !== null) throw error;
    },
  });
}

export type PasswordSignInFailure = 'invalid-credentials' | 'failed';

/** Error of the password sign-in, with the reason the page shows (S10). */
export class PasswordSignInError extends Error {
  readonly reason: PasswordSignInFailure;

  constructor(reason: PasswordSignInFailure, message: string) {
    super(message);
    this.name = 'PasswordSignInError';
    this.reason = reason;
  }
}

export interface PasswordCredentials {
  email: string;
  password: string;
}

/** E-mail and password sign-in, local only (S10, login-acesso/TD-02). */
export function usePasswordSignIn(): UseMutationResult<
  void,
  PasswordSignInError,
  PasswordCredentials
> {
  return useMutation({
    mutationFn: async ({ email, password }: PasswordCredentials) => {
      const { error } = await supabase().auth.signInWithPassword({
        email,
        password,
      });
      if (error === null) return;
      throw new PasswordSignInError(
        error.code === 'invalid_credentials' ? 'invalid-credentials' : 'failed',
        error.message,
      );
    },
  });
}

/**
 * "Sair": ends the session (server and stored copy) and goes back to the entry
 * screen without the "expired" message (S14).
 */
export function useSignOut(): UseMutationResult<void, Error, void> {
  return useMutation({
    mutationFn: async () => {
      userSigningOut = true;
      const { error } = await supabase().auth.signOut();
      if (error !== null) {
        userSigningOut = false;
        throw error;
      }
    },
  });
}

/** Marker the `before_user_created` hook puts in the refusal message (S2, S9). */
const NOT_AUTHORIZED_MARKER = 'not_authorized';

const RETURN_ERROR_PARAMS = ['error', 'error_code', 'error_description'];

export type ReturnError = 'not-authorized' | 'failed';

/**
 * Classifies the error Supabase Auth puts in the URL on the way back from the
 * OAuth provider (PKCE: query string; implicit: fragment). `not-authorized` when
 * the description carries the hook's marker, `failed` for any other error, `null`
 * when the URL has no error (S9).
 */
export function readReturnError(search: string, hash = ''): ReturnError | null {
  for (const raw of [search, hash]) {
    const params = new URLSearchParams(raw.replace(/^[?#]/, ''));
    if (!RETURN_ERROR_PARAMS.some((name) => params.has(name))) continue;
    const description = params.get('error_description') ?? '';
    return description.includes(NOT_AUTHORIZED_MARKER)
      ? 'not-authorized'
      : 'failed';
  }
  return null;
}

/**
 * Only the error parameters of `search` (`?error=...`), or `''`. The route guard
 * keeps them when it sends the user to the entry screen, so the message survives
 * the redirect from the app's origin to `/entrar`.
 */
export function returnErrorSearch(search: string): string {
  const params = new URLSearchParams(search.replace(/^\?/, ''));
  const kept = new URLSearchParams();
  for (const name of RETURN_ERROR_PARAMS) {
    const value = params.get(name);
    if (value !== null) kept.set(name, value);
  }
  const text = kept.toString();
  return text === '' ? '' : `?${text}`;
}
