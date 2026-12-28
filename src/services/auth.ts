import { getSupabase } from '@/lib/supabase';

export async function signUp(email: string, password: string) {
  const { data, error } = await getSupabase().auth.signUp({ email: email.trim(), password });
  if (error) throw error;
  // With email confirmation enabled, data.session is null until confirmation.
  return data;
}

export async function signIn(email: string, password: string) {
  const { data, error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await getSupabase().auth.signOut();
  if (error) throw error;
}

/**
 * What to tell the user when Supabase refuses: its own texts are sometimes technical ("Failed to
 * fetch", "email rate limit exceeded"). Never says whether an email has an account.
 */
export function authErrorMessage(cause: unknown) {
  const error = cause as { message?: string; status?: number; code?: string; name?: string } | null;
  const text = error?.message ?? '';
  if (error?.name === 'AuthRetryableFetchError' || cause instanceof TypeError || /fetch|network/i.test(text)) {
    return 'Can’t reach Wanderly right now. Check your internet connection and try again.';
  }
  if (error?.status === 429 || /rate limit|too many/i.test(text)) return 'Too many attempts. Please wait a few minutes and try again.';
  if (error?.code === 'invalid_credentials' || /invalid login credentials/i.test(text)) return 'The email or password is not right.';
  if (error?.code === 'email_not_confirmed' || /not confirmed/i.test(text)) return 'Confirm your email first: open the link we sent you, then log in.';
  if (error?.code === 'weak_password' || /password/i.test(text)) return 'Choose a stronger password: at least 8 characters, not easy to guess.';
  if (error?.code === 'user_already_exists' || /already registered/i.test(text)) return 'An account with this email already exists. Log in instead.';
  if (/email/i.test(text) && /invalid/i.test(text)) return 'Enter a valid email address.';
  return 'Something went wrong. Please try again.';
}
