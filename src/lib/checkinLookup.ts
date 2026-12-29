import type { SupabaseClient, User } from '@supabase/supabase-js'

export type CheckinLookup =
  | { state: 'ready' }
  | { state: 'done'; points: number; bonus: number; streak: number }
  | { state: 'failed'; message: string }

/** Saves the member's profile, which check-in needs, then looks for an earlier check-in. */
export async function loadCheckin(db: SupabaseClient, user: User, eventId: string): Promise<CheckinLookup> {
  const { error: saveError } = await db.from('profiles').upsert({
    id: user.id,
    email: user.email,
    full_name: user.user_metadata.full_name ?? user.email,
  })
  if (saveError) {
    console.error('Check-in: profile save failed', saveError.message)
    return { state: 'failed', message: "We couldn't save your profile, so you can't check in yet." }
  }

  const { data, error } = await db
    .from('checkins')
    .select('points_awarded, bonus_points, streak_count')
    .eq('user_id', user.id)
    .eq('event_id', eventId)
    .maybeSingle()
  if (error) {
    console.error('Check-in: lookup failed', error.message)
    return { state: 'failed', message: "We couldn't tell whether you've already checked in." }
  }

  if (!data) return { state: 'ready' }
  return { state: 'done', points: data.points_awarded, bonus: data.bonus_points, streak: data.streak_count }
}
