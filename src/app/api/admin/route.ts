import {
  fetchAll,
  summarize,
  type AttendanceRow,
  type EventRow,
  type FeedbackRow,
  type ProfileRow,
  type SendRow,
} from '@/lib/admin';
import { asAdmin } from '@/lib/adminRequest';
import type { adminClient } from '@/lib/supabaseAdmin';

// Sign-in emails, which members can't edit
async function signInEmails(db: NonNullable<ReturnType<typeof adminClient>>) {
  const emails = new Map<string, string>();
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    if (!data.users.length) return emails;
    for (const user of data.users) if (user.email) emails.set(user.id, user.email);
  }
}

// Members and their check-ins are private, so only this route reads all of them
export async function GET(request: Request) {
  return asAdmin(request, async (db) => {
    const [profiles, emails, checkins, sends, feedback, events] = await Promise.all([
      fetchAll<ProfileRow>((from, to) =>
        db.from('profiles').select('id, full_name, is_admin, created_at').order('id').range(from, to),
      ),
      signInEmails(db),
      fetchAll<AttendanceRow>((from, to) =>
        db.from('checkins').select('user_id, event_id, points_awarded, bonus_points, checked_in_at').order('id').range(from, to),
      ),
      fetchAll<SendRow>((from, to) =>
        db.from('feedback_sends').select('user_id, points_awarded').order('user_id').order('event_id').range(from, to),
      ),
      fetchAll<FeedbackRow>((from, to) =>
        db.from('feedback').select('event_id, rating, liked, improve, suggestions, would_return').order('id').range(from, to),
      ),
      fetchAll<EventRow>((from, to) =>
        db.from('events').select('id, slug, name, points, event_date, active_start, active_end, counts_toward_streak, description, category, thumbnail_url, is_public').order('id').range(from, to),
      ),
    ]);
    return Response.json(summarize(profiles, emails, checkins, sends, feedback, events, new Date()), {
      headers: { 'Cache-Control': 'no-store' },
    });
  });
}
