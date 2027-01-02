import { describe, expect, it } from 'vitest'
import { feedbackClosesAt, isFeedbackOpen } from './feedbackWindow'

const event = { event_date: '2027-01-06', active_end: '2027-01-07T03:00:00+00:00' }

describe('feedbackClosesAt', () => {
  it('is midnight at the end of the 9th day after the event', () => {
    // Ends 7pm on Wednesday January 6 in San Diego, so closes as Friday January 15 ends
    expect(feedbackClosesAt(event)?.toISOString()).toBe('2027-01-16T08:00:00.000Z')
  })

  it('counts from the day it ended in San Diego, not in UTC', () => {
    const late = { event_date: '2027-01-07', active_end: '2027-01-08T07:30:00Z' }
    expect(feedbackClosesAt(late)?.toISOString()).toBe('2027-01-17T08:00:00.000Z')
  })

  it.each([
    ['2027-01-06', '2027-01-16T08:00:00.000Z'], // standard time
    ['2026-10-07', '2026-10-17T07:00:00.000Z'], // daylight saving time
    ['2027-03-13', '2027-03-23T07:00:00.000Z'], // the night before the clocks go forward
    ['2026-10-28', '2026-11-07T08:00:00.000Z'], // the clocks go back before it closes
    ['2026-11-01', '2026-11-11T08:00:00.000Z'], // the day the clocks go back
  ])('without an end time, counts from %s in San Diego', (event_date, closes) => {
    expect(feedbackClosesAt({ event_date, active_end: null })?.toISOString()).toBe(closes)
  })

  it('is null for an event with no date', () => {
    expect(feedbackClosesAt({ event_date: null, active_end: null })).toBeNull()
  })
})

describe('isFeedbackOpen', () => {
  it('closes exactly at the deadline', () => {
    expect(isFeedbackOpen(event, new Date('2027-01-16T07:59:59Z'))).toBe(true)
    expect(isFeedbackOpen(event, new Date('2027-01-16T08:00:00Z'))).toBe(false)
  })

  it('opens exactly when the event ends', () => {
    expect(isFeedbackOpen(event, new Date('2027-01-07T02:59:59Z'))).toBe(false)
    expect(isFeedbackOpen(event, new Date('2027-01-07T03:00:00Z'))).toBe(true)
  })

  it('without an end time, opens at midnight in San Diego', () => {
    const dated = { event_date: '2027-01-06', active_end: null }
    expect(isFeedbackOpen(dated, new Date('2027-01-07T07:59:59Z'))).toBe(false)
    expect(isFeedbackOpen(dated, new Date('2027-01-07T08:00:00Z'))).toBe(true)
  })

  it('is closed for an event with no date', () => {
    expect(isFeedbackOpen({ event_date: null, active_end: null }, new Date())).toBe(false)
  })
})
