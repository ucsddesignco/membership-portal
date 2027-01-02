// How long members can send feedback. The database enforces the same rule:
// supabase/migrations/20270102000000_feedback_window.sql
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

/** When feedback closes: 9 days after the event ends. Null if the event has no date at all. */
export function feedbackClosesAt({ event_date, active_end }: EventTimes): Date | null {
  const end = active_end ? Date.parse(active_end) : event_date ? endOfDay(event_date) : null
  return end === null ? null : new Date(end + FEEDBACK_DAYS * 24 * HOUR)
}

export function isFeedbackOpen(event: EventTimes, now: Date): boolean {
  const closes = feedbackClosesAt(event)
  return closes !== null && now < closes
}

/** For example "Jan 9, 7:00 PM", in San Diego time */
export function formatDeadline(closes: Date): string {
  return closes.toLocaleString('en-US', {
    timeZone: ZONE,
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}
