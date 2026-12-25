import { authorizeAdmin } from './admin';
import { adminClient, bearerToken } from './supabaseAdmin';

export const fail = (status: number, error: string) =>
  Response.json({ error }, { status });

// Runs handle only for a signed-in admin
export async function asAdmin(
  request: Request,
  handle: (db: NonNullable<ReturnType<typeof adminClient>>) => Promise<Response>,
): Promise<Response> {
  const db = adminClient();
  if (!db) {
    console.error('Admin: SUPABASE_SECRET_KEY or the Supabase URL is not set');
    return fail(500, 'The admin page is not set up. SUPABASE_SECRET_KEY is missing.');
  }

  try {
    const check = await authorizeAdmin(
      {
        async userIdFor(token) {
          const { data, error } = await db.auth.getUser(token);
          return error ? null : (data.user?.id ?? null);
        },
        async isAdmin(userId) {
          const { data, error } = await db
            .from('profiles')
            .select('is_admin')
            .eq('id', userId)
            .maybeSingle();
          if (error) throw error;
          return data?.is_admin === true;
        },
      },
      bearerToken(request),
    );
    if (!check.ok) return fail(check.status, check.error);
    return await handle(db);
  } catch (error) {
    console.error('Admin request failed', error);
    return fail(500, 'Something went wrong. Please try again.');
  }
}
