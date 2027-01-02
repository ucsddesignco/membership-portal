'use client';

import { useEffect, useState } from 'react';
import type { AdminData } from '@/lib/admin';
import { arrivals, eventStatus, feedbackFor } from '@/lib/adminStats';
import { badgeLabel } from '@/lib/events';
import CopyLink from './CopyLink';
import { dateTime } from './fetch';
import PrivateTag from './PrivateTag';
import Stars from './Stars';
import { capsStyle, headingStyle, solidBtn } from './styles';

// How often the count refreshes while check-in is open
const LIVE_REFRESH_MS = 10_000;

const QUESTIONS = [
  ['liked', 'liked'],
  ['improve', 'could be better'],
  ['suggestions', 'suggestions'],
] as const;

export default function EventDetail({ data, event, reload, onEdit }: {
  data: AdminData;
  event: AdminData['events'][number];
  reload: () => Promise<unknown>;
  onEdit: () => void;
}) {
  const [tab, setTab] = useState<'attendees' | 'feedback'>('attendees');
  const [question, setQuestion] = useState<(typeof QUESTIONS)[number][0]>('liked');
  const status = eventStatus(event, new Date());
  // Also keep checking for an upcoming event, so the page turns live by itself
  const watching = status !== 'ended';

  useEffect(() => {
    if (!watching) return;
    const timer = setInterval(reload, LIVE_REFRESH_MS);
    return () => clearInterval(timer);
  }, [watching, reload]);

  const names = new Map(data.members.map((m) => [m.id, m.name]));
  const attendees = data.checkins
    .filter((c) => c.eventId === event.id)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const { counts, minutes } = arrivals(event, data.checkins);
  const most = Math.max(1, ...counts);
  const feedback = feedbackFor(data.feedback, event.id);

  const tabClass = (on: boolean) =>
    `min-h-11 cursor-pointer text-[13px] tracking-[0.1em] uppercase ${on ? 'text-[#f0f0f0]' : 'text-[#777] hover:text-[#f0f0f0]'}`;

  return (
    <div>
      <div className="mb-10 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 break-words">
          <h1 style={{ ...headingStyle, marginBottom: 8 }}>{event.name}{!event.is_public && <PrivateTag />}</h1>
          <div className="flex flex-wrap items-center gap-x-1 text-xs tracking-[0.06em] text-[#888]">
            <span>{badgeLabel(event.category) ?? 'no event type'} · {dateTime(event.active_start)} · {event.points} points · /e/{event.slug}</span>
            <CopyLink slug={event.slug} isPublic={event.is_public} />
          </div>
        </div>
        <button type="button" style={solidBtn} onClick={onEdit}>edit</button>
      </div>

      <div className="grid gap-px border border-[#1f1f1f] bg-[#1f1f1f] lg:grid-cols-[1fr_3fr]">
        <div className="bg-[#0f0f0f] px-7 py-8">
          <div data-testid="count" className="mb-2 text-[96px] leading-none">{attendees.length}</div>
          <div style={capsStyle}>
            {status === 'live' && <span className="text-[#e05a5a]">● live · </span>}
            {status === 'upcoming' ? 'upcoming' : 'checked in'}
          </div>
        </div>
        <div className="min-w-0 bg-[#0f0f0f] px-7 py-8">
          <div className="flex h-[140px] items-end gap-2 border-b border-[#333]" data-testid="arrivals">
            {counts.map((n, i) => (
              <span key={i} title={`${n} checked in from minute ${i * minutes}`} className="flex flex-1 flex-col items-center justify-end gap-1 text-[11px] text-[#888]">
                {n || ''}
                <span className="w-full rounded-t bg-[#3987e5]" style={{ height: (n / most) * 110 }} />
              </span>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-[#888]">
            <span>start</span>
            <span>every {minutes} min</span>
          </div>
        </div>
      </div>

      <section className="mt-12">
        <div role="tablist" className="mb-6 flex items-center gap-5">
          <button type="button" role="tab" aria-selected={tab === 'attendees'} onClick={() => setTab('attendees')} className={tabClass(tab === 'attendees')}>attendees</button>
          <span aria-hidden="true" className="h-5 w-px bg-white" />
          <button type="button" role="tab" aria-selected={tab === 'feedback'} onClick={() => setTab('feedback')} className={tabClass(tab === 'feedback')}>feedback</button>
        </div>

        {tab === 'attendees' &&
          (attendees.length ? (
            attendees.map((c) => (
              <div key={c.userId} data-testid="attendee" className="flex gap-4 border-b border-[#1a1a1a] py-3.5 text-[13px]">
                <span className="min-w-0 flex-1 break-words">{names.get(c.userId) ?? 'Unknown'}</span>
                <span className="text-[#888]">{new Date(c.at).toLocaleTimeString('en-US', { timeStyle: 'short' })}</span>
              </div>
            ))
          ) : (
            <p className="text-[13px] text-[#888]">no one yet</p>
          ))}

        {tab === 'feedback' &&
          (feedback ? (
            <>
              <div className="mb-6 flex flex-wrap items-center gap-4 text-[13px]">
                <Stars rating={feedback.average} />
                <span>{feedback.average} · {feedback.count} {feedback.count === 1 ? 'response' : 'responses'} · {feedback.wouldReturn}% would come again</span>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-1 border-b border-[#1f1f1f]">
                {QUESTIONS.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={question === key}
                    onClick={() => setQuestion(key)}
                    className={`min-h-11 cursor-pointer border-b text-xs tracking-[0.08em] uppercase ${question === key ? 'border-[#f0f0f0]' : 'border-transparent text-[#888]'}`}
                  >
                    {label} ({feedback[key].length})
                  </button>
                ))}
              </div>
              <ul className="h-[260px] overflow-y-auto" data-testid="responses">
                {feedback[question].map((text, i) => (
                  <li key={i} className="border-b border-[#1a1a1a] py-3.5 text-[13px] break-words whitespace-pre-wrap">{text}</li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-[13px] text-[#888]">no feedback yet</p>
          ))}
      </section>
    </div>
  );
}
