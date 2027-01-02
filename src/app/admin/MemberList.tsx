'use client';

import { useState } from 'react';
import type { AdminData } from '@/lib/admin';
import {
  currentFilters, eventOptions, joinedQuarters, listMembers, NO_FILTERS, type MemberFilters,
} from '@/lib/memberFilters';
import { sanDiegoDate } from './fetch';
import { Filter, Search, SortArrow } from './Filters';
import { MOTION } from './motion';
import { outlineBtn } from './styles';
import { useRowMotion } from './useRowMotion';

const row = 'grid grid-cols-3 gap-2 py-3.5 md:grid-cols-[2fr_2fr_1fr_1fr_1fr_1fr]';

// Column titles; the ones with a sort can be clicked
const columns: { title: string; sort?: Exclude<MemberFilters['sort'], ''> }[] = [
  { title: 'name', sort: 'name' }, { title: 'email' }, { title: 'role' },
  { title: 'events', sort: 'events' }, { title: 'points', sort: 'points' }, { title: 'last attended' },
];

export default function MemberList({ data }: { data: AdminData }) {
  const [chosen, setFilters] = useState(NO_FILTERS);
  const set = (change: Partial<MemberFilters>) => setFilters((current) => ({ ...current, ...change }));
  const filters = currentFilters(data, chosen);
  const members = listMembers(data, filters, new Date());
  const attended = eventOptions(data);
  const order = { sort: filters.sort, reverse: filters.reverse };
  const filtered = JSON.stringify({ ...filters, sort: NO_FILTERS.sort, reverse: NO_FILTERS.reverse }) !== JSON.stringify(NO_FILTERS);
  const sorted = filters.sort || 'points';
  const list = useRowMotion(members.map((m) => m.id).join());

  return (
    <div>
      <div className="mb-2">
        <Search value={filters.search} onChange={(search) => set({ search })} />
      </div>
      <div className="relative mb-3 flex flex-wrap items-center gap-2">
        <Filter icon="attendance" label="attendance" value={filters.attendance} onChange={(v) => set({ attendance: v as MemberFilters['attendance'] })} options={[
          { value: 'never', label: 'never came' },
          { value: 'once', label: 'came once' },
          { value: 'repeat', label: 'came 2+ times' },
        ]} />
        <Filter icon="lastActive" label="activity" value={filters.lastActive} onChange={(v) => set({ lastActive: v as MemberFilters['lastActive'] })} options={[
          { value: 'recent', label: 'active in last 30 days' },
          { value: 'inactive', label: 'not in last 30 days' },
        ]} />
        <Filter icon="event" label="event" value={filters.eventId} onChange={(eventId) => set({ eventId })} options={attended.map((e) => ({ value: e.id, label: e.name }))} />
        <Filter icon="joined" label="quarter joined" value={filters.joined} onChange={(joined) => set({ joined })} options={joinedQuarters(data.members).map((q) => ({ value: q, label: `joined ${q}` }))} />
        <Filter icon="role" label="role" value={filters.role} onChange={(v) => set({ role: v as MemberFilters['role'] })} options={[
          { value: 'admin', label: 'admins' },
          { value: 'member', label: 'members' },
        ]} />
      </div>

      {/* The table's columns, so the count starts where "last attended" does */}
      <div className="mb-6 grid min-h-10 grid-cols-[1fr_auto] items-center gap-2 text-xs text-[#888] md:grid-cols-[2fr_2fr_1fr_1fr_1fr_1fr]">
        <button type="button" style={outlineBtn} className={`justify-self-start ${MOTION.clear} ${filtered ? 'visible opacity-100' : 'invisible opacity-0'}`} onClick={() => setFilters({ ...NO_FILTERS, ...order })}>clear filters</button>
        <span role="status" className="md:col-start-6">{members.length} of {data.members.length} members</span>
      </div>

      <div className={`${row} border-b border-[#1f1f1f] text-[11px] tracking-[0.1em] text-[#888] uppercase max-md:flex max-md:gap-5`}>
        {columns.map(({ title, sort }) => {
          if (!sort) return <div key={title} className="max-md:hidden">{title}</div>;
          const active = sorted === sort;
          // Names run A to Z (up) first; numbers run most first (down)
          const direction = !active ? 'both' : (sort === 'name') !== filters.reverse ? 'up' : 'down';
          return (
            <button
              key={title}
              type="button"
              aria-pressed={active}
              aria-label={`sort by ${title}`}
              data-direction={direction}
              onClick={() => set(active ? { reverse: !filters.reverse } : { sort, reverse: false })}
              className={`flex cursor-pointer items-center gap-1 justify-self-start uppercase ${MOTION.colour} ${active ? 'text-[#f0f0f0]' : 'text-[#888] hover:text-[#ccc]'}`}
            >
              {title}
              <SortArrow direction={direction} />
            </button>
          );
        })}
      </div>
      <div ref={list} className="relative">
        {members.map((m) => (
          <div key={m.id} data-id={m.id} data-testid="member" className={`${row} border-b border-[#1a1a1a] text-[13px]`}>
          <div className="min-w-0 break-words max-md:col-span-3">{m.name}</div>
          <div className="min-w-0 break-words text-[#888] max-md:col-span-3">{m.email}</div>
          <div className="text-[#888]">{m.isAdmin ? 'Admin' : 'Member'}</div>
          <div>{m.events}<span className="md:hidden"> events</span></div>
          <div>{m.points}<span className="md:hidden"> points</span></div>
          <div className="text-[#888] max-md:col-span-3">
            <span className="md:hidden">last attended: </span>{m.lastAttended ? sanDiegoDate(m.lastAttended) : 'never'}
          </div>
        </div>
        ))}
      </div>
      {!members.length && <p className="py-6 text-[13px] text-[#888]">No members match.</p>}
    </div>
  );
}
