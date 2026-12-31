// Server-side check-in rules. Database access is passed in so the rules can be tested.
// Relative imports: Vitest has no config for the "@/" alias.
import { ALLOWED_DOMAIN_MESSAGE, checkinErrorMessage } from './checkinError';
import { bonusFor, computeStreak, type StreakEvent } from './streak';

export type CheckinEvent = StreakEvent & { points: number; is_public: boolean };

export type CheckinRow = {
  user_id: string;
  event_id: string;
  points_awarded: number;
  bonus_points: number;
  streak_count: number;
};

// Every method except insert throws if the database call fails
export type CheckinStore = {
  isAllowedEmail(email: string): Promise<boolean>;
  getEvent(eventId: string): Promise<CheckinEvent | null>;
  streakEventsBefore(activeStart: string | null): Promise<StreakEvent[]>;
  attendedEventIds(userId: string): Promise<string[]>;
  insert(row: CheckinRow): Promise<{ code?: string; message: string } | null>;
};

export type CheckinResult =
  | { ok: true; points: number; bonus: number; streak: number }
  | { ok: false; status: number; error: string };

const refuse = (status: number, error: string): CheckinResult => ({
  ok: false,
  status,
  error,
});

// userId and email must come from a verified login token
export async function checkIn(
  store: CheckinStore,
  user: { id: string; email?: string },
  eventId: string,
  now: Date,
): Promise<CheckinResult> {
  if (!user.email || !(await store.isAllowedEmail(user.email))) {
    return refuse(403, ALLOWED_DOMAIN_MESSAGE);
  }

  const event = await store.getEvent(eventId);
  // Private events don't exist as far as members are concerned
  if (!event?.is_public) return refuse(404, 'Event no longer exists.');
  if (event.active_start && now < new Date(event.active_start)) {
    return refuse(409, 'This event has not started yet.');
  }
  if (event.active_end && now > new Date(event.active_end)) {
    return refuse(409, 'This event has ended.');
  }

  let streak = 0;
  let bonus = 0;
  if (event.counts_toward_streak) {
    const [streakEvents, attended] = await Promise.all([
      store.streakEventsBefore(event.active_start),
      store.attendedEventIds(user.id),
    ]);
    streak = computeStreak(event, streakEvents, attended, now);
    bonus = bonusFor(event.points, streak);
  }

  const error = await store.insert({
    user_id: user.id,
    event_id: eventId,
    points_awarded: event.points,
    bonus_points: bonus,
    streak_count: streak,
  });
  if (error) {
    if (error.code === '23505') {
      return refuse(409, checkinErrorMessage(error));
    }
    throw new Error(`Check-in insert failed: ${error.code} ${error.message}`);
  }

  return { ok: true, points: event.points, bonus, streak };
}
