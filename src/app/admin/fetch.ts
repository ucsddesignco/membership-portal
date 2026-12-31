import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabaseClient';

export class AdminError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

// Returns null when signed out
export async function adminFetch(path: string, method = 'GET') {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();
  // Other errors mean signed out
  if (isAuthRetryableFetchError(error)) throw new Error('Could not reach the server.');
  if (!session) return null;
  const response = await fetch(path, {
    method,
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  const body = await response.json().catch(() => null);
  if (response.status === 401) return null;
  if (!response.ok) throw new AdminError(body?.error ?? 'Something went wrong. Please try again.', response.status);
  return body;
}

export const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : 'Could not reach the server.';

export const dateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : 'no time set';

export const sanDiegoDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/Los_Angeles',
  });
