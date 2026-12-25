import { createClient } from '@supabase/supabase-js';

// The secret key bypasses row-level security. Server code only: take the user only from the
// verified token, and never give this variable a NEXT_PUBLIC_ name.
export function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function bearerToken(request: Request): string | undefined {
  return request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
}
