import { fetchAll, summarize, type AttendanceRow, type EventRow, type ProfileRow } from '@/lib/admin';
import { asAdmin } from '@/lib/adminRequest';

// Members and their check-ins are private, so only this route reads all of them
export async function GET(request: Request) {
  return asAdmin(request, async (db) => {
    const [profiles, checkins, events] = await Promise.all([
      fetchAll<ProfileRow>((from, to) =>
        db.from('profiles').select('id, email, full_name, is_admin, created_at').order('id').range(from, to),
      ),
      fetchAll<AttendanceRow>((from, to) =>
        db.from('checkins').select('user_id, event_id, points_awarded, bonus_points, checked_in_at').order('id').range(from, to),
      ),
      fetchAll<EventRow>((from, to) =>
        db.from('events').select('id, slug, name, points, active_start, active_end, counts_toward_streak').order('id').range(from, to),
      ),
    ]);
    return Response.json(summarize(profiles, checkins, events, new Date()), {
      headers: { 'Cache-Control': 'no-store' },
    });
  });
}
