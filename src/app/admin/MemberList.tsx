'use client';

import { useState, type ReactNode } from 'react';
import type { AdminData } from '@/lib/admin';
import {
  currentFilters, eventOptions, joinedQuarters, listMembers, NO_FILTERS, type MemberFilters,
} from '@/lib/memberFilters';
import { sanDiegoDate } from './fetch';
import { outlineBtn } from './styles';

const paths = {
  search: 'M10.5 10.5L14 14M12 7a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
  attendance: 'M2.5 8.5l3.5 3.5 7.5-8',
  lastActive: 'M8 4.5V8l2.5 1.5M14 8A6 6 0 1 1 2 8a6 6 0 0 1 12 0Z',
  event: 'M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 2v3M10.5 2v3',
  joined: 'M9 13.5c0-2.5-2-4-4-4s-4 1.5-4 4M7.5 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM12.5 5.5v5M10 8h5',
  role: 'M8 1.5l5.5 2v4c0 3.5-2.5 6-5.5 7-3-1-5.5-3.5-5.5-7v-4z',
  sort: 'M5 3v10M2.5 10.5L5 13l2.5-2.5M11 13V3M8.5 5.5L11 3l2.5 2.5',
};

function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg width={14} height={14} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.2} aria-hidden className="shrink-0">
      <path d={paths[name]} />
    </svg>
  );
}

// A native select behind an icon, lit up while it is filtering
function Filter({ icon, label, value, active, onChange, children }: {
  icon: keyof typeof paths;
  label: string;
  value: string;
  active: boolean;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className={`flex min-w-0 items-center gap-2 border bg-[#111] pl-3 focus-within:border-[#888] ${active ? 'border-[#E799B3] text-[#f0f0f0]' : 'border-[#2a2a2a] text-[#888]'}`}>
      <Icon name={icon} />
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="w-full min-w-0 cursor-pointer bg-[#111] py-2 pr-2 text-xs outline-none md:max-w-[190px]">
        {children}
      </select>
    </label>
  );
}

const row = 'grid grid-cols-3 gap-2 py-3.5 md:grid-cols-[2fr_2fr_1fr_1fr_1fr_1fr]';

export default function MemberList({ data }: { data: AdminData }) {
  const [chosen, setFilters] = useState(NO_FILTERS);
  const set = (change: Partial<MemberFilters>) => setFilters((current) => ({ ...current, ...change }));
  const filters = currentFilters(data, chosen);
  const members = listMembers(data, filters, new Date());
  const attended = eventOptions(data);
  const filtered = JSON.stringify({ ...filters, sort: NO_FILTERS.sort }) !== JSON.stringify(NO_FILTERS);

  return (
    <div>
      <label className="mb-3 flex items-center gap-2 border border-[#2a2a2a] bg-[#111] px-3 text-[#888] focus-within:border-[#888] md:max-w-[420px]">
        <Icon name="search" />
        <input
          type="search"
          placeholder="search name or email..."
          aria-label="search members"
          value={filters.search}
          onChange={(e) => set({ search: e.target.value })}
          className="w-full bg-transparent py-2 text-[13px] text-[#f0f0f0] outline-none [color-scheme:dark]"
        />
      </label>

      <div className="mb-3 grid grid-cols-2 gap-2 md:flex md:flex-wrap">
        <Filter icon="attendance" label="attendance" value={filters.attendance} active={!!filters.attendance} onChange={(v) => set({ attendance: v as MemberFilters['attendance'] })}>
          <option value="">attendance</option>
          <option value="never">never came</option>
          <option value="once">came once</option>
          <option value="repeat">came 2+ times</option>
        </Filter>
        <Filter icon="lastActive" label="activity" value={filters.lastActive} active={!!filters.lastActive} onChange={(v) => set({ lastActive: v as MemberFilters['lastActive'] })}>
          <option value="">activity</option>
          <option value="recent">active in last 30 days</option>
          <option value="inactive">not in last 30 days</option>
        </Filter>
        <Filter icon="event" label="event" value={filters.eventId} active={!!filters.eventId} onChange={(eventId) => set({ eventId })}>
          <option value="">event</option>
          {attended.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </Filter>
        <Filter icon="joined" label="quarter joined" value={filters.joined} active={!!filters.joined} onChange={(joined) => set({ joined })}>
          <option value="">quarter joined</option>
          {joinedQuarters(data.members).map((q) => <option key={q} value={q}>joined {q}</option>)}
        </Filter>
        <Filter icon="role" label="role" value={filters.role} active={!!filters.role} onChange={(v) => set({ role: v as MemberFilters['role'] })}>
          <option value="">role</option>
          <option value="admin">admins</option>
          <option value="member">members</option>
        </Filter>
        <Filter icon="sort" label="sort" value={filters.sort} active={false} onChange={(v) => set({ sort: v as MemberFilters['sort'] })}>
          <option value="">sort</option>
          <option value="points">most points</option>
          <option value="events">most events</option>
          <option value="name">name A–Z</option>
        </Filter>
      </div>

      <div className="mb-6 flex min-h-9 items-center gap-4 text-xs text-[#888]">
        <span role="status">{members.length} of {data.members.length} members</span>
        {filtered && (
          <button type="button" style={outlineBtn} onClick={() => setFilters({ ...NO_FILTERS, sort: filters.sort })}>clear filters</button>
        )}
      </div>

      <div className={`${row} border-b border-[#1f1f1f] text-[11px] tracking-[0.1em] text-[#888] uppercase max-md:hidden`}>
        {['name', 'email', 'role', 'events', 'points', 'last attended'].map((h) => <div key={h}>{h}</div>)}
      </div>
      {members.map((m) => (
        <div key={m.id} data-testid="member" className={`${row} border-b border-[#1a1a1a] text-[13px]`}>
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
      {!members.length && <p className="py-6 text-[13px] text-[#888]">No members match.</p>}
    </div>
  );
}
