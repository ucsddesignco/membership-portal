import type { SupabaseClient } from '@supabase/supabase-js'
import { isFeedbackOpen, type EventTimes } from './feedbackWindow'

export type FeedbackAccess =
  | { state: 'open'; earned: number }
  | { state: 'closed' }
  | { state: 'failed' }

/** Only attendees can leave feedback, only once, and only after the event ends, until the deadline. */
export async function loadFeedbackAccess(
  db: SupabaseClient,
  userId: string,
  event: EventTimes & { id: string },
  now: Date,
): Promise<FeedbackAccess> {
  const [checkin, feedback] = await Promise.all([
    db
      .from('checkins')
      .select('points_awarded, bonus_points')
      .eq('user_id', userId)
      .eq('event_id', event.id)
      .maybeSingle(),
    db.from('feedback_sends').select('event_id').eq('user_id', userId).eq('event_id', event.id).maybeSingle(),
  ])

  // A failed lookup says nothing about whether they attended
  if (checkin.error || feedback.error) {
    console.error('Feedback: lookup failed', (checkin.error ?? feedback.error)?.message)
    return { state: 'failed' }
  }

  if (!checkin.data || feedback.data || !isFeedbackOpen(event, now)) return { state: 'closed' }
  return { state: 'open', earned: checkin.data.points_awarded + checkin.data.bonus_points }
}
