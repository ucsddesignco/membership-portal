import { describe, expect, it } from 'vitest';
import type { AdminData } from './admin';
import {
  arrivals, defaultIndex, eventStatus, feedbackFor, overview, periodsFor, retention, termLabel, termOf, turnout,
} from './adminStats';

const event = (id: string, start: string) => ({
  id, slug: id, name: id, points: 100, event_date: start.slice(0, 10), active_start: start,
  active_end: new Date(Date.parse(start) + 2 * 3600_000).toISOString(),
  counts_toward_streak: false, is_public: true, description: null, category: null, thumbnail_url: null, attendees: 0,
});
const events = [event('one', '2026-10-01T18:00:00Z'), event('two', '2026-10-08T18:00:00Z'), event('winter', '2027-01-10T18:00:00Z')];
const at = (userId: string, eventId: string, time = '2026-10-01T18:05:00Z') => ({ userId, eventId, at: time });
const checkins = [at('a', 'one'), at('b', 'one'), at('a', 'two'), at('c', 'two'), at('a', 'winter'), at('c', 'winter')];
const member = (id: string, joined: string) => ({ id, name: id, email: '', isAdmin: false, joined, events: 0, points: 0 });
const data: AdminData = {
  members: [member('a', '2026-09-20T00:00:00Z'), member('b', '2026-10-01T18:00:00Z'), member('c', '2026-10-08T18:00:00Z'), member('d', '2027-02-01T00:00:00Z')],
  events, checkins, activeMembers: 0, upcomingEvents: 0, feedback: [],
};

describe('termOf', () => {
  it.each([
    ['2026-09-01', 'Fall 2026'], ['2026-12-31', 'Fall 2026'], ['2027-01-01', 'Winter 2027'],
    ['2027-03-22', 'Winter 2027'], ['2027-03-23', 'Spring 2027'], ['2027-08-31', 'Spring 2027'],
  ])('%s is %s', (day, label) => expect(termLabel(termOf(day))).toBe(label));
  it('keeps winter in the school year that started the fall before', () => {
    expect(termOf('2027-01-05').year).toBe(2026);
  });
});

describe('periods', () => {
  const labels = (scale: 'quarter' | 'year' | 'all', now: string) => periodsFor(scale, events, new Date(now)).map((p) => p.label);
  it('lists quarters with events, and school years', () => {
    expect(labels('quarter', '2026-11-01T00:00:00Z')).toEqual(['Fall 2026', 'Winter 2027']);
    expect(labels('year', '2026-11-01T00:00:00Z')).toEqual(['2026–27']);
    expect(labels('all', '2026-11-01T00:00:00Z')).toEqual(['All years']);
  });
  it('includes the current quarter even with no events, but starts on the last with some', () => {
    const now = new Date('2027-04-10T00:00:00Z');
    const periods = periodsFor('quarter', events, now);
    expect(periods.map((p) => p.label)).toContain('Spring 2027');
    expect(periods[defaultIndex(periods, events, now)].label).toBe('Winter 2027');
  });
});

describe('attendance', () => {
  const now = new Date('2026-12-01T00:00:00Z');
  it('splits started events into first-time and returning, leaving out upcoming ones', () => {
    expect(turnout(events, checkins, now).map((r) => [r.total, r.firstTime, r.returning])).toEqual([[2, 2, 0], [2, 1, 1]]);
  });
  it('counts retention as repeat attendees over all attendees', () => {
    expect(retention(events.slice(0, 2), checkins)).toEqual([0, 33]);
    expect(retention(events, [])).toEqual([null, null, null]);
  });
  it('knows upcoming, live and ended', () => {
    expect(eventStatus(events[0], new Date('2026-10-01T17:00:00Z'))).toBe('upcoming');
    expect(eventStatus(events[0], new Date('2026-10-01T19:00:00Z'))).toBe('live');
    expect(eventStatus(events[0], now)).toBe('ended');
  });
  it('buckets arrivals, keeping early and late check-ins at the ends', () => {
    const { counts, minutes } = arrivals(events[0], [
      at('a', 'one', '2026-10-01T17:59:00Z'), at('b', 'one', '2026-10-01T18:16:00Z'), at('c', 'one', '2026-10-01T23:00:00Z'),
    ]);
    expect(minutes).toBe(15);
    expect(counts).toEqual([1, 1, 0, 0, 0, 0, 0, 1]);
  });
});

describe('overview', () => {
  const now = new Date('2027-02-15T00:00:00Z');
  const view = (scale: 'quarter' | 'year' | 'all', label: string) =>
    overview(data, periodsFor(scale, events, now).find((p) => p.label === label)!, scale, now);
  it('counts a past quarter up to its last event', () => {
    const fall = view('quarter', 'Fall 2026');
    expect([fall.totalMembers, fall.eventCount, fall.retentionRate]).toEqual([3, 2, 33]);
    expect(fall.members.series[0].values).toEqual([2, 3]);
  });
  it('runs the current quarter up to today', () => {
    const winter = view('quarter', 'Winter 2027');
    expect(winter.totalMembers).toBe(4);
    expect(winter.members.series[0].values).toEqual([3, 4]);
  });
  it('lists upcoming events after the current quarter, not after a past one', () => {
    const early = new Date('2026-12-31T20:00:00Z');
    const [fall] = periodsFor('quarter', events, early);
    const list = overview(data, fall, 'quarter', early);
    expect(list.timeline.map((e) => e.id)).toEqual(['one', 'two', 'winter']);
    expect(list.eventCount).toBe(2);
    expect(view('quarter', 'Fall 2026').timeline.map((e) => e.id)).toEqual(['one', 'two']);
  });
  it('compares school years by quarter in the all view', () => {
    const all = view('all', 'All years');
    expect(all.attendance.series).toEqual([{ name: '2026–27', color: '#3987e5', values: [2, 2, null] }]);
    expect(all.retentionRate).toBe(67);
  });
});

describe('drafts', () => {
  const draft = { ...event('draft', '2027-04-10T18:00:00Z'), is_public: false };
  const undated = { ...draft, id: 'undated', event_date: null, active_start: null, active_end: null };
  const withDrafts = { ...data, events: [...events, draft, undated] };
  const now = new Date('2027-01-20T00:00:00Z');
  const periods = periodsFor('quarter', withDrafts.events, now);
  const view = (label: string) => overview(withDrafts, periods.find((p) => p.label === label)!, 'quarter', now);

  it('lists them, with undated ones last, without counting them', () => {
    expect(view('Winter 2027').timeline.map((e) => e.id)).toEqual(['winter', 'draft', 'undated']);
    expect(view('Winter 2027').eventCount).toBe(1);
  });
  it('can step to a quarter that only has a draft', () => {
    expect(view('Spring 2027').timeline.map((e) => e.id)).toEqual(['draft']);
    expect(view('Spring 2027').eventCount).toBe(0);
  });
});

describe('feedbackFor', () => {
  const row = (rating: number, wouldReturn: boolean, suggestions: string | null) => ({
    eventId: 'one', rating, liked: 'L', improve: 'I', wouldReturn, suggestions,
  });
  it('averages ratings and drops empty suggestions', () => {
    expect(feedbackFor([row(5, true, ' '), row(4, false, 'S'), row(4, true, null)], 'one'))
      .toMatchObject({ count: 3, average: 4.3, wouldReturn: 67, suggestions: ['S'] });
  });
  it('is null without feedback', () => expect(feedbackFor([], 'one')).toBeNull());
});
