import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadFeedbackAccess } from './feedbackAccess'

type Result = { data: unknown; error: unknown }
const found = (data: unknown): Result => ({ data, error: null })
const broken: Result = { data: null, error: { message: 'network down' } }
const checkin = found({ points_awarded: 100, bonus_points: 40 })

function fakeDb(results: Record<'checkins' | 'feedback_sends', Result>) {
  return {
    from: (table: 'checkins' | 'feedback_sends') => {
      const query = { select: () => query, eq: () => query, maybeSingle: async () => results[table] }
      return query
    },
  } as unknown as SupabaseClient
}

const event = { id: 'e1', event_date: '2027-01-06', active_end: '2027-01-07T03:00:00Z' }
const open = new Date('2027-01-08T00:00:00Z')

describe('loadFeedbackAccess', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it.each([
    ['check-in', broken, found(null)],
    ['feedback', checkin, broken],
  ])('fails, without closing the form, when the %s lookup fails', async (_, checkins, feedback) => {
    expect(await loadFeedbackAccess(fakeDb({ checkins, feedback_sends: feedback }), 'u1', event, open)).toEqual({ state: 'failed' })
  })

  it('opens for an attendee who has not sent feedback', async () => {
    const db = fakeDb({ checkins: checkin, feedback_sends: found(null) })
    expect(await loadFeedbackAccess(db, 'u1', event, open)).toEqual({ state: 'open', earned: 140 })
  })

  it('closes after the deadline', async () => {
    const db = fakeDb({ checkins: checkin, feedback_sends: found(null) })
    const late = new Date('2027-01-17T00:00:00Z')
    expect(await loadFeedbackAccess(db, 'u1', event, late)).toEqual({ state: 'closed' })
  })

  it.each([
    ['did not attend', found(null), found(null)],
    ['already sent it', checkin, found({ event_id: 'e1' })],
  ])('closes for a member who %s', async (_, checkins, feedback) => {
    expect(await loadFeedbackAccess(fakeDb({ checkins, feedback_sends: feedback }), 'u1', event, open)).toEqual({ state: 'closed' })
  })
})
