import { describe, expect, it } from 'vitest';
import type { AdminData, Member } from './admin';
import { currentFilters, eventOptions, joinedQuarters, listMembers, NO_FILTERS, type MemberFilters } from './memberFilters';

const now = new Date('2026-12-31T20:00:00Z');
const member = (id: string, events: number, points: number, joined: string, isAdmin = false): Member => ({
  id, name: id, email: `${id}@ucsd.edu`, isAdmin, joined, events, points,
});
const data: AdminData = {
  members: [
    member('cara', 0, 0, '2026-10-01T20:00:00Z'),
    member('abe', 2, 100, '2026-04-01T20:00:00Z', true),
    member('bea', 1, 300, '2026-10-02T20:00:00Z'),
  ],
  checkins: [
    { userId: 'abe', eventId: 'one', at: '2026-10-05T20:00:00Z' },
    { userId: 'abe', eventId: 'two', at: '2026-12-20T20:00:00Z' },
    { userId: 'bea', eventId: 'one', at: '2026-10-05T20:00:00Z' },
  ],
  events: [], feedback: [], activeMembers: 0, upcomingEvents: 0,
};
const ids = (change: Partial<MemberFilters>) =>
  listMembers(data, { ...NO_FILTERS, ...change }, now).map((m) => m.id);

describe('member list', () => {
  it('sorts by points, events or name', () => {
    expect(ids({})).toEqual(['bea', 'abe', 'cara']);
    expect(ids({ sort: 'events' })).toEqual(['abe', 'bea', 'cara']);
    expect(ids({ sort: 'name' })).toEqual(['abe', 'bea', 'cara']);
  });
  it('reverses the sorted column, keeping ties in name order', () => {
    expect(ids({ reverse: true })).toEqual(['cara', 'abe', 'bea']);
    expect(ids({ sort: 'name', reverse: true })).toEqual(['cara', 'bea', 'abe']);
  });
  it('filters by attendance, last active, event, quarter joined and role', () => {
    expect(ids({ attendance: 'never' })).toEqual(['cara']);
    expect(ids({ attendance: 'once' })).toEqual(['bea']);
    expect(ids({ attendance: 'repeat' })).toEqual(['abe']);
    expect(ids({ lastActive: 'recent' })).toEqual(['abe']);
    expect(ids({ lastActive: 'inactive' })).toEqual(['bea', 'cara']);
    expect(ids({ eventId: 'two' })).toEqual(['abe']);
    expect(ids({ joined: 'Fall 2026' })).toEqual(['bea', 'cara']);
    expect(ids({ role: 'admin' })).toEqual(['abe']);
    expect(ids({ role: 'member' })).toEqual(['bea', 'cara']);
  });
  it('combines filters with search', () => {
    expect(ids({ search: ' BEA@', joined: 'Fall 2026' })).toEqual(['bea']);
    expect(ids({ search: 'abe', attendance: 'never' })).toEqual([]);
  });
  it('reports the last check-in and the quarters people joined', () => {
    expect(listMembers(data, NO_FILTERS, now)[1].lastAttended).toBe('2026-12-20T20:00:00Z');
    expect(joinedQuarters(data.members)).toEqual(['Fall 2026', 'Spring 2026']);
  });
});

describe('filter choices follow the data', () => {
  const event = (id: string, day: string, attendees: number): AdminData['events'][number] => ({
    id, slug: id, name: id, points: 10, event_date: day, active_start: `${day}T20:00:00Z`, active_end: null,
    counts_toward_streak: false, description: null, category: null, thumbnail_url: null, is_public: true, attendees,
  });
  const before = { ...data, events: [event('one', '2026-10-05', 2), event('empty', '2026-10-06', 0)] };

  it('offers a new event once someone checks in', () => {
    expect(eventOptions(before).map((e) => e.id)).toEqual(['one']);
    const after = { ...before, events: [...before.events, event('new', '2027-04-02', 1)] };
    expect(eventOptions(after).map((e) => e.id)).toEqual(['new', 'one']);
  });
  it('offers a new quarter once someone joins in it, in any later year', () => {
    const after = { ...data, members: [...data.members, member('dev', 0, 0, '2029-01-10T20:00:00Z')] };
    expect(joinedQuarters(after.members)[0]).toBe('Winter 2029');
  });
  it('drops a choice that no longer exists', () => {
    const chosen = { ...NO_FILTERS, eventId: 'gone', joined: 'Winter 2020', role: 'admin' as const };
    expect(currentFilters(before, chosen)).toEqual({ ...NO_FILTERS, role: 'admin' });
    expect(currentFilters(before, { ...NO_FILTERS, eventId: 'one' }).eventId).toBe('one');
  });
});
