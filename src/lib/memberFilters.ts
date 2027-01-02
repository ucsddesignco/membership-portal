// Filtering and sorting for the admin member list.
import { ACTIVE_DAYS, type AdminData, type Member } from './admin';
import { datedEvents, sanDiegoDay, termLabel, termOf } from './adminStats';

export type MemberFilters = {
  search: string;
  attendance: '' | 'never' | 'once' | 'repeat';
  lastActive: '' | 'recent' | 'inactive';
  eventId: string;
  joined: string; // a quarter label, such as "Fall 2026"
  role: '' | 'admin' | 'member';
  sort: '' | 'points' | 'events' | 'name'; // '' is by points
};

export const NO_FILTERS: MemberFilters = {
  search: '', attendance: '', lastActive: '', eventId: '', joined: '', role: '', sort: '',
};

export type ListedMember = Member & { lastAttended: string | null };

const joinedQuarter = (member: Member) => termLabel(termOf(sanDiegoDay(member.joined)));

// The quarters members joined in, newest first
export const joinedQuarters = (members: Member[]) => [
  ...new Set([...members].sort((a, b) => Date.parse(b.joined) - Date.parse(a.joined)).map(joinedQuarter)),
];

// Events someone has checked in to, newest first
export const eventOptions = (data: AdminData) =>
  datedEvents(data.events).filter((e) => e.attendees > 0).reverse();

// Drops a choice that is no longer offered, such as a deleted event, so it can't keep filtering unseen
export const currentFilters = (data: AdminData, filters: MemberFilters): MemberFilters => ({
  ...filters,
  eventId: eventOptions(data).some((e) => e.id === filters.eventId) ? filters.eventId : '',
  joined: joinedQuarters(data.members).includes(filters.joined) ? filters.joined : '',
});

export function listMembers(data: AdminData, filters: MemberFilters, now: Date): ListedMember[] {
  const last = new Map<string, string>();
  const atEvent = new Set<string>();
  for (const c of data.checkins) {
    const previous = last.get(c.userId);
    if (!previous || Date.parse(c.at) > Date.parse(previous)) last.set(c.userId, c.at);
    if (c.eventId === filters.eventId) atEvent.add(c.userId);
  }
  const activeSince = now.getTime() - ACTIVE_DAYS * 24 * 60 * 60 * 1000;
  const query = filters.search.trim().toLowerCase();
  const attendance = { never: (n: number) => n === 0, once: (n: number) => n === 1, repeat: (n: number) => n > 1 };

  return data.members
    .map((m) => ({ ...m, lastAttended: last.get(m.id) ?? null }))
    .filter((m) => {
      const recent = m.lastAttended !== null && Date.parse(m.lastAttended) >= activeSince;
      return (
        (m.name.toLowerCase().includes(query) || m.email.toLowerCase().includes(query)) &&
        (!filters.attendance || attendance[filters.attendance](m.events)) &&
        (!filters.lastActive || recent === (filters.lastActive === 'recent')) &&
        (!filters.eventId || atEvent.has(m.id)) &&
        (!filters.joined || joinedQuarter(m) === filters.joined) &&
        (!filters.role || m.isAdmin === (filters.role === 'admin'))
      );
    })
    .sort(
      (a, b) =>
        (filters.sort === 'name' ? 0 : b[filters.sort || 'points'] - a[filters.sort || 'points']) ||
        a.name.localeCompare(b.name),
    );
}
