// Rules for the admin page. Database access is passed in so they can be tested.

import { badgeLabel } from './events';

export type AdminStore = {
  // null when the token is not valid
  userIdFor(token: string): Promise<string | null>;
  isAdmin(userId: string): Promise<boolean>;
};

export type AdminCheck =
  | { ok: true }
  | { ok: false; status: number; error: string };

export async function authorizeAdmin(
  store: AdminStore,
  token: string | undefined,
): Promise<AdminCheck> {
  const userId = token ? await store.userIdFor(token) : null;
  if (!userId) return { ok: false, status: 401, error: 'Please sign in again.' };
  if (!(await store.isAdmin(userId))) {
    return { ok: false, status: 403, error: 'Admins only.' };
  }
  return { ok: true };
}

export type ProfileRow = {
  id: string;
  full_name: string | null;
  is_admin: boolean;
  created_at: string;
};

export type AttendanceRow = {
  user_id: string;
  event_id: string;
  points_awarded: number;
  bonus_points: number;
  checked_in_at: string;
};

// Who has sent feedback, which is stored apart from the answers
export type SendRow = {
  user_id: string;
  points_awarded: number;
};

export type FeedbackRow = {
  event_id: string;
  rating: number;
  liked: string;
  improve: string;
  suggestions: string | null;
  would_return: boolean;
};

export type EventRow = {
  id: string;
  slug: string;
  name: string;
  points: number;
  event_date?: string | null;
  active_start: string | null;
  active_end: string | null;
  counts_toward_streak: boolean;
  description: string | null;
  category: string | null;
  thumbnail_url: string | null;
  is_public: boolean;
};

export type Member = {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
  joined: string;
  events: number;
  points: number;
};

export type AdminData = {
  members: Member[];
  events: (EventRow & { attendees: number })[];
  activeMembers: number;
  upcomingEvents: number;
  checkins: { userId: string; eventId: string; at: string }[];
  // Feedback is shown without names, so who sent it is left out
  feedback: {
    eventId: string;
    rating: number;
    liked: string;
    improve: string;
    suggestions: string | null;
    wouldReturn: boolean;
  }[];
};

export const ACTIVE_DAYS = 30;
// Fewer answers are too easy to match to a person. The database applies the same minimum.
export const MIN_RESPONSES = 3;

export function summarize(
  profiles: ProfileRow[],
  // From sign-in, by user id. profiles.email can be edited by the member.
  emails: Map<string, string>,
  checkins: AttendanceRow[],
  sends: SendRow[],
  feedback: FeedbackRow[],
  events: EventRow[],
  now: Date,
): AdminData {
  const totals = new Map<string, { events: number; points: number }>();
  const attendees = new Map<string, number>();
  const active = new Set<string>();
  const activeSince = now.getTime() - ACTIVE_DAYS * 24 * 60 * 60 * 1000;

  for (const c of checkins) {
    const total = totals.get(c.user_id) ?? { events: 0, points: 0 };
    total.events += 1;
    total.points += c.points_awarded + c.bonus_points;
    totals.set(c.user_id, total);
    attendees.set(c.event_id, (attendees.get(c.event_id) ?? 0) + 1);
    if (Date.parse(c.checked_in_at) >= activeSince) active.add(c.user_id);
  }
  // Feedback earns points too, as in totalPoints (events.ts)
  for (const f of sends) {
    const total = totals.get(f.user_id) ?? { events: 0, points: 0 };
    total.points += f.points_awarded;
    totals.set(f.user_id, total);
  }

  const responses = new Map<string, number>();
  for (const f of feedback) responses.set(f.event_id, (responses.get(f.event_id) ?? 0) + 1);

  return {
    members: profiles
      .map((p) => ({
        id: p.id,
        name: p.full_name || emails.get(p.id) || 'Unknown',
        email: emails.get(p.id) ?? '',
        isAdmin: p.is_admin,
        joined: p.created_at,
        events: totals.get(p.id)?.events ?? 0,
        points: totals.get(p.id)?.points ?? 0,
      }))
      .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name)),
    // Newest first; events without a start time go last
    events: events
      .map((e) => ({ ...e, attendees: attendees.get(e.id) ?? 0 }))
      .sort((a, b) => Date.parse(b.active_start ?? '1970-01-01') - Date.parse(a.active_start ?? '1970-01-01')),
    activeMembers: active.size,
    upcomingEvents: events.filter(
      (e) => e.active_end !== null && Date.parse(e.active_end) > now.getTime(),
    ).length,
    checkins: checkins.map((c) => ({ userId: c.user_id, eventId: c.event_id, at: c.checked_in_at })),
    feedback: feedback.filter((f) => responses.get(f.event_id)! >= MIN_RESPONSES).map((f) => ({
      eventId: f.event_id,
      rating: f.rating,
      liked: f.liked,
      improve: f.improve,
      suggestions: f.suggestions,
      wouldReturn: f.would_return,
    })),
  };
}

// The database returns at most 1000 rows per request, so read page by page
export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  size = 1000,
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + size - 1);
    if (error) throw error;
    if (!data?.length) return rows;
    rows.push(...data);
  }
}

export type EventForm = {
  name: string;
  slug: string;
  points: string;
  start: string; // datetime-local value, in the browser's time zone
  end: string;
  countsTowardStreak: boolean;
  description: string;
  category: string;
  thumbnailUrl: string;
  isPublic: boolean;
};

// A link name as it's typed or pasted: lowercase, with one hyphen for any run of spaces or hyphens
export function toSlug(text: string): string {
  return text.toLowerCase().replace(/[\s-]+/g, '-');
}

// No hyphen at either end. Applied on leaving the field, so one can be typed between words.
export function trimSlug(slug: string): string {
  return slug.replace(/^-+|-+$/g, '');
}

// The other end of an event, an hour and a half from the one entered and on the same day.
// Both are datetime-local values.
export function otherTime(value: string, entered: 'start' | 'end'): string {
  const [date, time] = value.split('T');
  if (!time) return '';
  const [hours, minutes] = time.split(':').map(Number);
  const shifted = hours * 60 + minutes + (entered === 'start' ? 90 : -90);
  const total = Math.min(Math.max(shifted, 0), 23 * 60 + 59);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date}T${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

export type EventValues = Omit<EventRow, 'id' | 'event_date'> & { event_date: string | null };

export function parseEventForm(
  form: EventForm,
): { ok: true; values: EventValues } | { ok: false; error: string } {
  const fail = (error: string) => ({ ok: false as const, error });
  const name = form.name.trim();
  const slug = trimSlug(form.slug.trim());
  const points = Number(form.points);
  const start = new Date(form.start);
  const end = new Date(form.end);

  if (!name) return fail('Enter an event name.');
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    return fail('The link name can use lowercase letters, numbers and dashes.');
  }
  if (!form.points.trim() || !Number.isInteger(points) || points < 0) {
    return fail('Points must be a whole number, 0 or more.');
  }
  // A private event can be saved before its times are known
  const untimed = !form.isPublic && !form.start && !form.end;
  if (!untimed && (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()))) {
    return fail('Enter a start and end time.');
  }
  if (!untimed && end.getTime() - start.getTime() < 30 * 60 * 1000) {
    return fail('The event must end at least 30 minutes after it starts.');
  }
  // A private draft may not have one yet; a public event needs one for its badge
  const category = badgeLabel(form.category);
  if (!category && (form.isPublic || form.category.trim())) return fail('Choose a category.');
  const thumbnailUrl = form.thumbnailUrl.trim();
  // A local database serves uploads over http
  if (thumbnailUrl && !/^(https:\/\/|http:\/\/(127\.0\.0\.1|localhost):)\S+$/.test(thumbnailUrl)) {
    return fail('The image link must start with https://');
  }

  return {
    ok: true,
    values: {
      name,
      slug,
      points,
      active_start: untimed ? null : start.toISOString(),
      active_end: untimed ? null : end.toISOString(),
      counts_toward_streak: form.countsTowardStreak,
      // The Events page leaves out events with no date
      event_date: untimed ? null : start.toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }),
      description: form.description.trim() || null,
      category,
      thumbnail_url: thumbnailUrl || null,
      is_public: form.isPublic,
    },
  };
}

const COLUMNS: Record<keyof EventForm, (keyof EventValues)[]> = {
  name: ['name'],
  slug: ['slug'],
  points: ['points'],
  start: ['active_start', 'event_date'],
  end: ['active_end'],
  countsTowardStreak: ['counts_toward_streak'],
  description: ['description'],
  category: ['category'],
  thumbnailUrl: ['thumbnail_url'],
  isPublic: ['is_public'],
};

// Only what was edited, so saving doesn't undo someone else's change to another field
export function changedValues(before: EventForm, after: EventForm, values: EventValues): Partial<EventValues> {
  const keys = (Object.keys(COLUMNS) as (keyof EventForm)[]).filter((k) => before[k] !== after[k]);
  return Object.fromEntries(keys.flatMap((k) => COLUMNS[k].map((column) => [column, values[column]])));
}

// ISO time to the value a datetime-local input expects
export function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
