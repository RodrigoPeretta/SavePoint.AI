import { supabase } from './supabase';

/** The access token of the current session (renewed by supabase-js when needed). */
export async function sessionToken(): Promise<string> {
  const { data, error } = await supabase().auth.getSession();
  if (error !== null) throw error;
  if (data.session === null) throw new Error('no session');
  return data.session.access_token;
}
