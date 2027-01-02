import { describe, expect, it } from 'vitest';
import {
  authorizeAdmin,
  fetchAll,
  changedValues,
  otherTime,
  toSlug,
  trimSlug,
  parseEventForm,
  summarize,
  toLocalInput,
  type AdminStore,
  type EventForm,
} from './admin';

const store: AdminStore = {
  userIdFor: async (token) => (token === 'bad' ? null : token),
  isAdmin: async (id) => id === 'boss',
};

describe('authorizeAdmin', () => {
  it.each([undefined, 'bad'])('rejects token %s with 401', async (token) => {
    expect(await authorizeAdmin(store, token)).toMatchObject({ ok: false, status: 401 });
  });
  it('rejects a non-admin with 403', async () => {
    expect(await authorizeAdmin(store, 'member')).toMatchObject({ ok: false, status: 403 });
  });
  it('allows an admin', async () => {
    expect(await authorizeAdmin(store, 'boss')).toEqual({ ok: true });
  });
});

describe('summarize', () => {
  const now = new Date('2026-06-30T00:00:00Z');
  const profile = (id: string) => ({
    id,
    full_name: null,
    is_admin: false,
    created_at: '2026-01-01T00:00:00Z',
  });
  const event = (id: string, start: string | null, end: string | null) => ({
    id,
    slug: id,
    name: id,
    points: 100,
    active_start: start,
    active_end: end,
    counts_toward_streak: false,
    is_public: true,
    description: null,
    category: null,
    thumbnail_url: null,
  });
  const checkin = (user_id: string, event_id: string, at: string) => ({
    user_id,
    event_id,
    points_awarded: 100,
    bonus_points: 20,
    checked_in_at: at,
  });

  const data = summarize(
    [profile('a'), profile('b'), profile('c')],
    new Map([['a', 'a@ucsd.edu'], ['b', 'b@ucsd.edu']]),
    [checkin('b', 'old', '2026-01-02T00:00:00Z'), checkin('b', 'new', '2026-06-29T00:00:00Z')],
    [{ user_id: 'b', points_awarded: 20 }],
    // 'old' has enough responses to show, 'new' has one too few
    ['old', 'old', 'old', 'new', 'new'].map((event_id) => ({ event_id, rating: 4, liked: 'x', improve: 'y', suggestions: null, would_return: true })),
    [
      event('old', '2026-01-02T00:00:00Z', '2026-01-02T02:00:00Z'),
      event('none', null, null),
      event('new', '2026-07-01T00:00:00Z', '2026-07-01T02:00:00Z'),
    ],
    now,
  );

  it('totals check-in, bonus and feedback points and ranks members', () => {
    expect(data.members.map((m) => [m.id, m.name, m.events, m.points])).toEqual([
      ['b', 'b@ucsd.edu', 2, 260],
      ['a', 'a@ucsd.edu', 0, 0],
      ['c', 'Unknown', 0, 0],
    ]);
  });
  it('leaves out the answers of events with fewer than 3 responses', () => {
    expect(data.feedback.map((f) => f.eventId)).toEqual(['old', 'old', 'old']);
  });
  it('counts attendees and sorts newest first', () => {
    expect(data.events.map((e) => [e.id, e.attendees])).toEqual([
      ['new', 1],
      ['old', 1],
      ['none', 0],
    ]);
  });
  it('counts recent members and events that have not ended', () => {
    expect(data.activeMembers).toBe(1);
    expect(data.upcomingEvents).toBe(1);
  });
});

describe('fetchAll', () => {
  it('reads every page, even when the server returns fewer rows than asked', async () => {
    const all = [1, 2, 3, 4, 5];
    const rows = await fetchAll(
      async (from) => ({ data: all.slice(from, from + 2), error: null }),
      1000,
    );
    expect(rows).toEqual(all);
  });
  it('throws on a database error', async () => {
    await expect(fetchAll(async () => ({ data: null, error: new Error('no') }))).rejects.toThrow('no');
  });
});

describe('parseEventForm', () => {
  const form = {
    name: ' GBM 1 ',
    slug: 'gbm-1',
    points: '100',
    start: '2026-06-01T18:00',
    end: '2026-06-01T19:00',
    countsTowardStreak: true,
    description: ' Meet the board ',
    category: 'gbm',
    thumbnailUrl: '',
    isPublic: true,
  };

  it('returns database values', () => {
    const result = parseEventForm(form);
    expect(result).toMatchObject({ ok: true, values: { name: 'GBM 1', points: 100 } });
    if (result.ok) expect(toLocalInput(result.values.active_start)).toBe(form.start);
  });
  it('trims optional fields and stores blanks as null', () => {
    expect(parseEventForm(form)).toMatchObject({
      values: { description: 'Meet the board', category: 'GBM', thumbnail_url: null },
    });
  });
  it('needs a known category to be public, but not as a draft', () => {
    expect(parseEventForm({ ...form, category: '' })).toMatchObject({ ok: false, error: 'Choose a category.' });
    expect(parseEventForm({ ...form, category: 'Gala', isPublic: false })).toMatchObject({ ok: false });
    expect(parseEventForm({ ...form, category: '', isPublic: false })).toMatchObject({ values: { category: null } });
  });
  it('dates the event in San Diego time', () => {
    // 05:00 UTC on Jan 6 is the evening of Jan 5 in San Diego
    const result = parseEventForm({ ...form, start: toLocalInput('2026-01-06T05:00:00Z'), end: toLocalInput('2026-01-06T06:00:00Z') });
    expect(result).toMatchObject({ values: { event_date: '2026-01-05' } });
  });
  it('accepts an upload to a local database', () => {
    expect(parseEventForm({ ...form, thumbnailUrl: 'http://127.0.0.1:54321/storage/v1/object/public/event-thumbnails/a.webp' }).ok).toBe(true);
  });

  it.each([
    { name: ' ' },
    { slug: 'Has Space' },
    { points: '' },
    { points: '-1' },
    { points: '1.5' },
    { start: '' },
    { thumbnailUrl: 'javascript:alert(1)' },
    { thumbnailUrl: 'http://example.com/a.png' },
    { end: '2026-06-01T18:29' },
  ])('rejects %o', (change) => {
    expect(parseEventForm({ ...form, ...change }).ok).toBe(false);
  });
});

describe('drafts and partial saves', () => {
  const draft: EventForm = {
    name: 'Draft', slug: 'draft', points: '100', start: '', end: '', countsTowardStreak: false,
    description: '', category: '', thumbnailUrl: '', isPublic: false,
  };
  it('saves a private event without times, but not a public one', () => {
    expect(parseEventForm(draft)).toMatchObject({ ok: true, values: { active_start: null, event_date: null, is_public: false } });
    expect(parseEventForm({ ...draft, isPublic: true })).toMatchObject({ ok: false });
    expect(parseEventForm({ ...draft, start: '2027-01-10T18:00' })).toMatchObject({ ok: false });
  });
  it('sends only the edited fields', () => {
    const after = { ...draft, description: 'Copy' };
    const parsed = parseEventForm(after);
    expect(parsed.ok && changedValues(draft, after, parsed.values)).toEqual({ description: 'Copy' });
  });
});

describe('link names', () => {
  it('lowercases and turns spaces into one hyphen', () => {
    expect(toSlug('Fall  GBM - 1')).toBe('fall-gbm-1');
    expect(toSlug('Fall ')).toBe('fall-');
  });
  it('drops hyphens at the ends', () => {
    expect(trimSlug('-fall-gbm-')).toBe('fall-gbm');
  });
});

describe('otherTime', () => {
  it.each([
    ['start', '2027-01-10T18:30', '2027-01-10T20:00'],
    ['end', '2027-01-10T20:00', '2027-01-10T18:30'],
    ['start', '2027-01-10T23:00', '2027-01-10T23:59'],
    ['end', '2027-01-10T01:00', '2027-01-10T00:00'],
    ['start', '', ''],
  ] as const)('from %s %s', (entered, value, expected) => {
    expect(otherTime(value, entered)).toBe(expected);
  });
});
