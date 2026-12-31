import { describe, expect, it, vi } from 'vitest';
import { checkIn, type CheckinEvent, type CheckinStore } from './checkin';

const now = new Date('2026-01-05T01:00:00Z');
const user = { id: 'user-1', email: 'member@ucsd.edu' };

const event: CheckinEvent = {
  is_public: true,
  id: 'now',
  points: 100,
  active_start: '2026-01-05T00:00:00Z',
  active_end: '2026-01-05T02:00:00Z',
  counts_toward_streak: true,
};

const prior = {
  id: 'prior',
  active_start: '2026-01-04T00:00:00Z',
  active_end: '2026-01-04T02:00:00Z',
  counts_toward_streak: true,
};

function fakeStore(overrides: Partial<CheckinStore> = {}) {
  return {
    isAllowedEmail: vi.fn(async (email: string) => email.endsWith('@ucsd.edu')),
    getEvent: vi.fn(async () => event),
    streakEventsBefore: vi.fn(async () => [prior]),
    attendedEventIds: vi.fn(async () => ['prior']),
    insert: vi.fn<CheckinStore['insert']>(async () => null),
    ...overrides,
  } satisfies CheckinStore;
}

describe('checkIn', () => {
  it('treats a private event as missing', async () => {
    const store = fakeStore({ getEvent: vi.fn(async () => ({ ...event, is_public: false })) });
    expect(await checkIn(store, user, 'now', now)).toMatchObject({ ok: false, status: 404 });
    expect(store.insert).not.toHaveBeenCalled();
  });

  it('records server-computed points, bonus and streak', async () => {
    const store = fakeStore();
    expect(await checkIn(store, user, 'now', now)).toEqual({
      ok: true,
      points: 100,
      bonus: 20,
      streak: 2,
    });
    expect(store.insert).toHaveBeenCalledWith({
      user_id: 'user-1',
      event_id: 'now',
      points_awarded: 100,
      bonus_points: 20,
      streak_count: 2,
    });
  });

  it('gives no bonus or streak for a non-streak event', async () => {
    const store = fakeStore({
      getEvent: vi.fn(async () => ({ ...event, counts_toward_streak: false })),
    });
    expect(await checkIn(store, user, 'now', now)).toMatchObject({
      bonus: 0,
      streak: 0,
    });
  });

  it('allows an event with no time window', async () => {
    const store = fakeStore({
      getEvent: vi.fn(async () => ({
        ...event,
        active_start: null,
        active_end: null,
      })),
    });
    expect(await checkIn(store, user, 'now', now)).toMatchObject({ ok: true });
  });

  it.each([
    ['another domain', 'outsider@example.com'],
    ['a lookalike domain', 'spoof@ucsd.edu.example.com'],
    ['no email', undefined],
  ])('refuses %s', async (_name, email) => {
    const store = fakeStore();
    expect(await checkIn(store, { id: 'x', email }, 'now', now)).toEqual({
      ok: false,
      status: 403,
      error: 'Check-in requires a @ucsd.edu account.',
    });
    expect(store.insert).not.toHaveBeenCalled();
  });

  it.each([
    ['an unknown event', null, 'Event no longer exists.'],
    [
      'an event not yet started',
      { ...event, active_start: '2026-01-05T01:00:01Z' },
      'This event has not started yet.',
    ],
    [
      'an ended event',
      { ...event, active_end: '2026-01-05T00:59:59Z' },
      'This event has ended.',
    ],
  ])('refuses %s', async (_name, found, error) => {
    const store = fakeStore({ getEvent: vi.fn(async () => found) });
    expect(await checkIn(store, user, 'now', now)).toMatchObject({
      ok: false,
      error,
    });
    expect(store.insert).not.toHaveBeenCalled();
  });

  it('refuses a repeat check-in', async () => {
    const store = fakeStore({
      insert: vi.fn(async () => ({ code: '23505', message: 'duplicate' })),
    });
    expect(await checkIn(store, user, 'now', now)).toEqual({
      ok: false,
      status: 409,
      error: "You've already checked into this event.",
    });
  });

  it('does not report a setup fault as a rejected account', async () => {
    const store = fakeStore({
      insert: vi.fn(async () => ({ code: '42501', message: 'denied' })),
    });
    await expect(checkIn(store, user, 'now', now)).rejects.toThrow('42501');
  });
});
