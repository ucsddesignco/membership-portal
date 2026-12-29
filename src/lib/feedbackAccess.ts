import type { SupabaseClient } from '@supabase/supabase-js'

export type FeedbackAccess =
  | { state: 'open'; earned: number }
  | { state: 'closed' }
  | { state: 'failed' }

/** Only attendees can leave feedback, and only once. */
export async function loadFeedbackAccess(
  db: SupabaseClient,
  userId: string,
  eventId: string,
): Promise<FeedbackAccess> {
  const [checkin, feedback] = await Promise.all([
    db
      .from('checkins')
      .select('points_awarded, bonus_points')
      .eq('user_id', userId)
      .eq('event_id', eventId)
      .maybeSingle(),
    db.from('feedback').select('id').eq('user_id', userId).eq('event_id', eventId).maybeSingle(),
  ])

  // A failed lookup says nothing about whether they attended
  if (checkin.error || feedback.error) {
    console.error('Feedback: lookup failed', (checkin.error ?? feedback.error)?.message)
    return { state: 'failed' }
  }

  if (!checkin.data || feedback.data) return { state: 'closed' }
  return { state: 'open', earned: checkin.data.points_awarded + checkin.data.bonus_points }
}
