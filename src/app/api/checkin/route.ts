import { createClient } from '@supabase/supabase-js';
import { checkIn, type CheckinStore } from '@/lib/checkin';

// The secret key bypasses row-level security. Take the user only from the verified token,
// and never give this variable a NEXT_PUBLIC_ name.
function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function storeFor(db: NonNullable<ReturnType<typeof adminClient>>): CheckinStore {
  return {
    async isAllowedEmail(email) {
      const { data, error } = await db.rpc('is_allowed_email', { email });
      if (error) throw error;
      return data === true;
    },
    async getEvent(eventId) {
      const { data, error } = await db
        .from('events')
        .select('id, points, active_start, active_end, counts_toward_streak')
        .eq('id', eventId)
        .maybeSingle();
      // 22P02: the id is not a UUID, so no such event exists
      if (error?.code === '22P02') return null;
      if (error) throw error;
      return data;
    },
    async streakEventsBefore(activeStart) {
      let query = db
        .from('events')
        .select('id, active_start, active_end, counts_toward_streak')
        .eq('counts_toward_streak', true);
      if (activeStart) query = query.lt('active_start', activeStart);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    async attendedEventIds(userId) {
      const { data, error } = await db
        .from('checkins')
        .select('event_id')
        .eq('user_id', userId);
      if (error) throw error;
      return data.map((c) => c.event_id);
    },
    async insert(row) {
      const { error } = await db.from('checkins').insert(row);
      return error;
    },
  };
}

const fail = (status: number, error: string) =>
  Response.json({ error }, { status });

export async function POST(request: Request) {
  const db = adminClient();
  if (!db) {
    console.error('Check-in: SUPABASE_SECRET_KEY or the Supabase URL is not set');
    return fail(500, 'Check-in is not set up. Please tell an organizer.');
  }

  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return fail(401, 'Please sign in again.');

  const body = await request.json().catch(() => null);
  const eventId: unknown = body?.eventId;
  if (typeof eventId !== 'string') return fail(400, 'Missing event.');

  try {
    const {
      data: { user },
      error,
    } = await db.auth.getUser(token);
    if (error || !user) {
      console.error('Check-in: token rejected', error?.message);
      return fail(401, 'Please sign in again.');
    }

    const result = await checkIn(storeFor(db), user, eventId, new Date());
    if (!result.ok) return fail(result.status, result.error);
    return Response.json(result);
  } catch (error) {
    console.error('Check-in failed', error);
    return fail(500, 'Check-in failed. Please try again.');
  }
}
