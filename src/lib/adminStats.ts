// The numbers behind the admin charts and event pages. Pure functions, so they can be tested.
import type { AdminData } from './admin';

type AdminEvent = AdminData['events'][number];
type Checkin = AdminData['checkins'][number];

export const QUARTERS = ['Fall', 'Winter', 'Spring'] as const;
export type Term = { year: number; quarter: (typeof QUARTERS)[number] }; // year: when the school year starts
export type Scale = 'quarter' | 'year' | 'all';

const DAY_MS = 24 * 60 * 60 * 1000;

export const sanDiegoDay = (when: Date | string) =>
  new Date(when).toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });

// YYYY-MM-DD to the UCSD quarter. Winter ends by March 22; summer counts with spring.
export function termOf(day: string): Term {
  const year = Number(day.slice(0, 4));
  const monthDay = day.slice(5);
  if (monthDay >= '09-01') return { year, quarter: 'Fall' };
  return { year: year - 1, quarter: monthDay <= '03-22' ? 'Winter' : 'Spring' };
}

export const schoolYear = (year: number) => `${year}–${String(year + 1).slice(2)}`;

export const termLabel = ({ year, quarter }: Term) =>
  `${quarter} ${quarter === 'Fall' ? year : year + 1}`;

export const eventDay = (event: AdminEvent) =>
  event.event_date ?? (event.active_start ? sanDiegoDay(event.active_start) : null);

export type Period = { label: string; has: (day: string) => boolean };

const rank = (term: Term) => term.year * 3 + QUARTERS.indexOf(term.quarter);

// The quarters or school years that can be stepped through, oldest first: those with events,
// plus the current one.
export function periodsFor(scale: Scale, events: AdminEvent[], now: Date): Period[] {
  if (scale === 'all') return [{ label: 'All years', has: () => true }];
  const today = termOf(sanDiegoDay(now));
  const terms = [today, ...events.flatMap((e) => (eventDay(e) ? [termOf(eventDay(e)!)] : []))];
  terms.sort((a, b) => rank(a) - rank(b));
  const unique = new Map(
    terms.map((t) => [scale === 'year' ? schoolYear(t.year) : termLabel(t), t]),
  );
  return [...unique].map(([label, term]) => ({
    label,
    has: (day) => {
      const t = termOf(day);
      return t.year === term.year && (scale === 'year' || t.quarter === term.quarter);
    },
  }));
}

// Where the stepper starts: the current period, unless it has no events yet and an earlier one does
export function defaultIndex(periods: Period[], events: AdminEvent[], now: Date): number {
  const today = sanDiegoDay(now);
  const hasEvents = (p: Period) => events.some((e) => eventDay(e) !== null && p.has(eventDay(e)!));
  const current = periods.findIndex((p) => p.has(today));
  for (let i = current; i >= 0; i--) if (hasEvents(periods[i])) return i;
  return Math.max(current, 0);
}

const startsAt = (e: AdminEvent) => Date.parse(e.active_start ?? `${eventDay(e)}T12:00:00Z`);

export type EventStatus = 'upcoming' | 'live' | 'ended';

export function eventStatus(event: AdminEvent, now: Date): EventStatus {
  // A draft with no time yet hasn't happened
  if (!eventDay(event)) return 'upcoming';
  if (startsAt(event) > now.getTime()) return 'upcoming';
  return event.active_end && Date.parse(event.active_end) > now.getTime() ? 'live' : 'ended';
}

// Dated events, oldest first
export const datedEvents = (events: AdminEvent[]) =>
  events.filter((e) => eventDay(e) !== null).sort((a, b) => startsAt(a) - startsAt(b));

export type EventTurnout = { event: AdminEvent; total: number; firstTime: number; returning: number };

// Every started event, oldest first. "First time" means no check-in at any earlier event.
export function turnout(events: AdminEvent[], checkins: Checkin[], now: Date): EventTurnout[] {
  const seen = new Set<string>();
  return datedEvents(events)
    .filter((e) => eventStatus(e, now) !== 'upcoming')
    .map((event) => {
      const here = checkins.filter((c) => c.eventId === event.id);
      const firstTime = here.filter((c) => !seen.has(c.userId)).length;
      here.forEach((c) => seen.add(c.userId));
      return { event, total: here.length, firstTime, returning: here.length - firstTime };
    });
}

// Retention: of the people who came to at least one of these events, the share who came to two
// or more. One value per event, counting up to and including it. null until someone has come.
export function retention(events: AdminEvent[], checkins: Checkin[]): (number | null)[] {
  const visits = new Map<string, number>();
  return events.map((event) => {
    for (const c of checkins) {
      if (c.eventId === event.id) visits.set(c.userId, (visits.get(c.userId) ?? 0) + 1);
    }
    if (!visits.size) return null;
    const back = [...visits.values()].filter((n) => n > 1).length;
    return Math.round((100 * back) / visits.size);
  });
}

export type Series = { name: string; color: string; values: (number | null)[] };
export type ChartData = { labels: string[]; series: Series[]; percent?: boolean };

const WHITE = '#f0f0f0';
const BLUE = '#3987e5';
const ORANGE = '#d95926';
const YEAR_COLORS = [BLUE, ORANGE, '#199e70'];

const shortDate = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

const membersBy = (data: AdminData, day: string) =>
  data.members.filter((m) => sanDiegoDay(m.joined) <= day).length;

export function overview(data: AdminData, period: Period, scale: Scale, now: Date) {
  const today = sanDiegoDay(now);
  // Private events are drafts: they're listed in the timeline, but not counted or charted
  const published = data.events.filter((e) => e.is_public);
  const events = datedEvents(published).filter((e) => period.has(eventDay(e)!));
  const rows = turnout(published, data.checkins, now).filter((r) => period.has(eventDay(r.event)!));
  const started = rows.map((r) => r.event);
  const rates = retention(started, data.checkins);

  // The end of the period, or today if it isn't over
  let end = today;
  if (!period.has(today)) {
    end = events.length ? eventDay(events[events.length - 1])! : today;
  }
  const totalMembers = scale === 'all' ? data.members.length : membersBy(data, end < today ? end : today);

  let members: ChartData;
  let attendance: ChartData;
  let kept: ChartData;

  if (scale === 'all') {
    const years = [...new Set(datedEvents(published).map((e) => termOf(eventDay(e)!).year))].sort();
    const inYear = (year: number) => started.filter((e) => termOf(eventDay(e)!).year === year);
    members = {
      labels: years.map(schoolYear),
      series: [{ name: 'members', color: WHITE, values: years.map((y) => membersBy(data, `${y + 1}-08-31`)) }],
    };
    kept = {
      percent: true,
      labels: years.map(schoolYear),
      series: [{ name: 'retention', color: WHITE, values: years.map((y) => retention(inYear(y), data.checkins).at(-1) ?? null) }],
    };
    attendance = {
      labels: [...QUARTERS],
      series: years.slice(-YEAR_COLORS.length).map((year, i) => ({
        name: schoolYear(year),
        color: YEAR_COLORS[i],
        values: QUARTERS.map((quarter) => {
          const these = rows.filter((r) => {
            const t = termOf(eventDay(r.event)!);
            return t.year === year && t.quarter === quarter;
          });
          return these.length ? Math.round(these.reduce((sum, r) => sum + r.total, 0) / these.length) : null;
        }),
      })),
    };
  } else {
    const labels = started.map((e) => shortDate(eventDay(e)!));
    // Members who joined since the last event still show up on the line
    const days = started.map((e) => eventDay(e)!);
    if (period.has(today) && days.at(-1) !== today) days.push(today);
    members = {
      labels: days.map(shortDate),
      series: [{ name: 'members', color: WHITE, values: days.map((d) => membersBy(data, d)) }],
    };
    kept = { percent: true, labels, series: [{ name: 'retention', color: WHITE, values: rates }] };
    attendance = {
      labels,
      series: [
        { name: 'total', color: WHITE, values: rows.map((r) => r.total) },
        { name: 'first time', color: ORANGE, values: rows.map((r) => r.firstTime) },
        { name: 'returning', color: BLUE, values: rows.map((r) => r.returning) },
      ],
    };
  }

  return {
    totalMembers,
    eventCount: events.length,
    retentionRate: rates.at(-1) ?? null,
    members,
    attendance,
    kept,
    // The current period also lists what's coming up after it, then drafts with no date yet
    timeline: [
      ...datedEvents(data.events).filter(
        (e) => period.has(eventDay(e)!) || (period.has(today) && eventStatus(e, now) === 'upcoming'),
      ),
      ...(period.has(today) ? data.events.filter((e) => !e.is_public && !eventDay(e)) : []),
    ],
  };
}

// Check-ins over the length of the event, in equal steps of at least 15 minutes
export function arrivals(event: AdminEvent, checkins: Checkin[], buckets = 8) {
  const start = startsAt(event);
  const length = event.active_end ? Date.parse(event.active_end) - start : 2 * 60 * 60 * 1000;
  const quarterHour = 15 * 60 * 1000;
  const step = Math.max(1, Math.ceil(length / buckets / quarterHour)) * quarterHour;
  const counts: number[] = Array(Math.min(buckets, Math.max(1, Math.ceil(Math.min(length, DAY_MS * 7) / step)))).fill(0);
  for (const c of checkins) {
    if (c.eventId !== event.id) continue;
    const i = Math.floor((Date.parse(c.at) - start) / step);
    counts[Math.min(counts.length - 1, Math.max(0, i))] += 1;
  }
  return { counts, minutes: step / 60000 };
}

export function feedbackFor(feedback: AdminData['feedback'], eventId: string) {
  const rows = feedback.filter((f) => f.eventId === eventId);
  if (!rows.length) return null;
  const average = rows.reduce((sum, f) => sum + f.rating, 0) / rows.length;
  const written = (pick: (f: (typeof rows)[number]) => string | null) =>
    rows.flatMap((f) => pick(f)?.trim() || []);
  return {
    count: rows.length,
    average: Math.round(average * 10) / 10,
    wouldReturn: Math.round((100 * rows.filter((f) => f.wouldReturn).length) / rows.length),
    liked: written((f) => f.liked),
    improve: written((f) => f.improve),
    suggestions: written((f) => f.suggestions),
  };
}
