// When members can send feedback: from the end of the event, for 9 days. The database enforces the same rule:
// supabase/migrations/20270102020000_anonymous_feedback.sql
export const FEEDBACK_DAYS = 9

export type EventTimes = { event_date: string | null; active_end: string | null }

const HOUR = 3_600_000
const ZONE = 'America/Los_Angeles'

// Midnight in San Diego after a YYYY-MM-DD day, which is 07:00 or 08:00 UTC
function endOfDay(date: string): number {
  const [year, month, day] = date.split('-').map(Number)
  const standard = Date.UTC(year, month - 1, day + 1, 8)
  const hour = new Date(standard).toLocaleString('en-US', { timeZone: ZONE, hour: 'numeric', hourCycle: 'h23' })
  return Number(hour) === 0 ? standard : standard - HOUR
}

// Without an end time, the event ends with its day. Null if it has neither.
function endsAt({ event_date, active_end }: EventTimes): number | null {
  return active_end ? Date.parse(active_end) : event_date ? endOfDay(event_date) : null
}

/** When feedback closes: 9 days after the event ends. Null if the event has no date at all. */
export function feedbackClosesAt(event: EventTimes): Date | null {
  const end = endsAt(event)
  return end === null ? null : new Date(end + FEEDBACK_DAYS * 24 * HOUR)
}

export function isFeedbackOpen(event: EventTimes, now: Date): boolean {
  const end = endsAt(event)
  const closes = feedbackClosesAt(event)
  return end !== null && closes !== null && now.getTime() >= end && now < closes
}
