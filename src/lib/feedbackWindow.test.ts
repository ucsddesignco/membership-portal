import { describe, expect, it } from 'vitest'
import { feedbackClosesAt, formatDeadline, isFeedbackOpen } from './feedbackWindow'

const event = { event_date: '2027-01-06', active_end: '2027-01-07T03:00:00+00:00' }

describe('feedbackClosesAt', () => {
  it('is 9 days after check-in ends', () => {
    expect(feedbackClosesAt(event)?.toISOString()).toBe('2027-01-16T03:00:00.000Z')
  })

  it.each([
    ['2027-01-06', '2027-01-16T08:00:00.000Z'], // standard time
    ['2026-10-07', '2026-10-17T07:00:00.000Z'], // daylight saving time
    ['2027-03-13', '2027-03-23T08:00:00.000Z'], // the night before the clocks go forward
    ['2026-11-01', '2026-11-11T08:00:00.000Z'], // the day the clocks go back
  ])('without an end time, counts from the end of %s in San Diego', (event_date, closes) => {
    expect(feedbackClosesAt({ event_date, active_end: null })?.toISOString()).toBe(closes)
  })

  it('is null for an event with no date', () => {
    expect(feedbackClosesAt({ event_date: null, active_end: null })).toBeNull()
  })
})

describe('isFeedbackOpen', () => {
  it('closes exactly at the deadline', () => {
    expect(isFeedbackOpen(event, new Date('2027-01-16T02:59:59Z'))).toBe(true)
    expect(isFeedbackOpen(event, new Date('2027-01-16T03:00:00Z'))).toBe(false)
  })

  it('is closed for an event with no date', () => {
    expect(isFeedbackOpen({ event_date: null, active_end: null }, new Date())).toBe(false)
  })
})

describe('formatDeadline', () => {
  it('shows San Diego time', () => {
    expect(formatDeadline(new Date('2027-01-16T03:00:00Z'))).toBe('Jan 15, 7:00 PM')
  })
})
