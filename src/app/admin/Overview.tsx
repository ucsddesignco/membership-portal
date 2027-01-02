'use client';

import { Fragment, useState } from 'react';
import type { AdminData } from '@/lib/admin';
import {
  defaultIndex, eventDay, eventStatus, overview, periodsFor, sanDiegoDay, type Scale,
} from '@/lib/adminStats';
import LineChart from './LineChart';
import { capsStyle, headingStyle } from './styles';

type Metric = 'members' | 'active' | 'events' | 'retention';

const SCALES: Scale[] = ['quarter', 'year', 'all'];

export default function Overview({ data, openEvent }: { data: AdminData; openEvent: (id: string) => void }) {
  // Read on every render, so a refresh moves past events and into new quarters
  const now = new Date();
  const [metric, setMetric] = useState<Metric>('members');
  const [scale, setScale] = useState<Scale>('quarter');
  // A period's label, so it stays chosen when new periods appear. null: wherever defaultIndex says
  const [picked, setPicked] = useState<string | null>(null);

  const periods = periodsFor(scale, data.events, now);
  const found = periods.findIndex((p) => p.label === picked);
  // Drafts can be stepped to, but don't decide where the page opens
  const index = found >= 0 ? found : defaultIndex(periods, data.events.filter((e) => e.is_public), now);
  const period = periods[index];
  const view = overview(data, period, scale, now);

  const tiles: { id: Metric; label: string; value: string | number }[] = [
    { id: 'members', label: 'total members', value: view.totalMembers },
    { id: 'active', label: 'active in last 30 days', value: data.activeMembers },
    { id: 'events', label: 'total events', value: view.eventCount },
    { id: 'retention', label: 'retention rate', value: view.retentionRate === null ? '–' : `${view.retentionRate}%` },
  ];
  const titles: Record<Metric, string> = {
    members: 'total members',
    active: scale === 'all' ? 'event turnout, average' : 'event turnout',
    events: 'past and upcoming events',
    retention: 'share of attendees who came to 2 or more events',
  };
  const chart = { members: view.members, active: view.attendance, events: null, retention: view.kept }[metric];

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 style={headingStyle}>overview</h1>
        <div className="flex flex-wrap items-center gap-4">
          <div role="group" aria-label="time span" className="flex border border-[#333]">
            {SCALES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={scale === s}
                onClick={() => { setScale(s); setPicked(null); }}
                className={`relative -my-px cursor-pointer border px-3 py-2.5 text-[11px] leading-4 tracking-[0.1em] uppercase first:-ml-px last:-mr-px ${scale === s ? 'z-10 border-white bg-black text-white' : 'border-transparent text-[#999] hover:text-[#f0f0f0]'}`}
              >
                {s}
              </button>
            ))}
          </div>
          {/* Fixed widths, so the arrows stay put as the label changes */}
          <div className="flex items-center">
            <button type="button" aria-label="previous period" disabled={index === 0} onClick={() => setPicked(periods[index - 1].label)} className="size-9 cursor-pointer disabled:cursor-default disabled:opacity-25">‹</button>
            <span data-testid="period" aria-live="polite" className="w-[120px] text-center text-[13px]">{period.label}</span>
            <button type="button" aria-label="next period" disabled={index === periods.length - 1} onClick={() => setPicked(periods[index + 1].label)} className="size-9 cursor-pointer disabled:cursor-default disabled:opacity-25">›</button>
          </div>
        </div>
      </div>

      <div className="border border-[#1f1f1f] bg-[#1f1f1f]">
        <div className="grid grid-cols-2 gap-px lg:grid-cols-4">
          {tiles.map((tile) => (
            <button
              key={tile.id}
              type="button"
              aria-pressed={metric === tile.id}
              onClick={() => setMetric(tile.id)}
              className={`flex h-[128px] cursor-pointer items-center px-6 text-left text-[#777] transition-colors hover:bg-[#1c1c1c] hover:text-[#f0f0f0] ${metric === tile.id ? 'bg-[#141414] text-[#f0f0f0] shadow-[inset_0_-3px_0_#E799B3]' : 'bg-[#0f0f0f]'}`}
            >
              <span>
                <span className="mb-1.5 block text-[36px] text-[#f0f0f0]">{tile.value}</span>
                <span className="block" style={capsStyle}>{tile.label}</span>
              </span>
            </button>
          ))}
        </div>

        {/* One fixed height for every chart and the event list */}
        <section aria-label={titles[metric]} data-testid="panel" className="mt-px flex h-[440px] flex-col gap-5 bg-[#141414] p-6">
          <div className="flex min-h-10 flex-wrap content-start justify-between gap-x-4 gap-y-2">
            <h2 style={capsStyle}>{titles[metric]}</h2>
            {chart && chart.series.length > 1 && (
              <div className="flex flex-wrap gap-4 text-xs text-[#ccc]">
                {chart.series.map((s) => (
                  <span key={s.name} className="flex items-center gap-1.5">
                    <span className="h-0.5 w-3.5" style={{ background: s.color }} />{s.name}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="min-h-0 flex-1">
            {chart ? <LineChart {...chart} /> : <Timeline events={view.timeline} now={now} openEvent={openEvent} />}
          </div>
        </section>
      </div>
    </div>
  );
}

function Timeline({ events, now, openEvent }: { events: AdminData['events']; now: Date; openEvent: (id: string) => void }) {
  if (!events.length) {
    return <div className="flex h-full items-center justify-center" style={capsStyle}>no events</div>;
  }
  const today = sanDiegoDay(now);
  // Where the today line goes: before the first event that hasn't started
  const next = events.findIndex((e) => eventStatus(e, now) === 'upcoming');
  const marker = (
    <li className="flex items-center gap-3 py-1.5 text-[11px] tracking-[0.1em] text-[#E799B3] uppercase">
      <span className="h-px flex-1 bg-[#E799B3]" />
      today · {new Date(`${today}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}
      <span className="h-px flex-1 bg-[#E799B3]" />
    </li>
  );

  return (
    <ul className="h-full overflow-y-auto">
      {events.map((event, i) => {
        const status = eventStatus(event, now);
        const day = eventDay(event);
        const draft = !event.is_public;
        // Pink for a draft, white for a published event; filled once it has started
        const colour = draft ? 'border-[#E799B3]' : 'border-[#f0f0f0]';
        const fill = status === 'upcoming' ? '' : draft ? 'bg-[#E799B3]' : 'bg-[#f0f0f0]';
        return (
          <Fragment key={event.id}>
            {i === next && marker}
            <li>
              <button type="button" onClick={() => openEvent(event.id)} className="flex min-h-11 w-full cursor-pointer items-center gap-4 text-left text-[13px] hover:bg-[#1c1c1c]">
                <span className="w-14 shrink-0 text-xs text-[#999]">
                  {day ? new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) : '–'}
                </span>
                <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full border ${colour} ${fill}`} />
                <span className={`min-w-0 flex-1 truncate ${status === 'upcoming' ? '' : 'text-[#aaa]'}`}>{event.name}</span>
                <span className="shrink-0 pr-2 text-xs text-[#999]">{draft ? (day ? 'draft' : 'draft · no date yet') : status === 'ended' ? `${event.attendees} checked in` : status}</span>
              </button>
            </li>
          </Fragment>
        );
      })}
      {next === -1 && marker}
    </ul>
  );
}
