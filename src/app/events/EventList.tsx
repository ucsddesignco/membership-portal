'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { isUpcoming } from '@/lib/events'
import { feedbackClosesAt, formatDeadline } from '@/lib/feedbackWindow'
import { supabase } from '@/lib/supabaseClient'
import type { PortalPanelProps } from '../(portal)/portalPages'
import { CheckIcon, ChevronIcon } from '../icons'
import CategoryBadge from './CategoryBadge'

type EventItem = {
  id: string
  slug: string
  name: string
  thumbnail_url: string | null
  event_date: string // YYYY-MM-DD
  description: string | null
  category: string | null
  attended: boolean
  upcoming: boolean // not attended, and in the future or still open for check-in
  earned: number
  feedbackSent: boolean
  feedbackClosesAt: Date | null
  feedbackOpen: boolean
}

export default function EventsPanel({ user, active }: PortalPanelProps) {
  return (
    <div className="mx-auto mt-8 w-full max-w-[329px] pb-10 font-nb">
      <EventList user={user} active={active} />
    </div>
  )
}

function EventList({ user, active }: PortalPanelProps) {
  // Flyers wait until this page is first on screen, so a Dashboard visit doesn't download them all.
  // loading="lazy" doesn't help: collapsed rows still count as visible to the browser.
  const [seen, setSeen] = useState(active)
  if (active && !seen) setSeen(true)
  const [events, setEvents] = useState<EventItem[] | null>(null)
  const [failed, setFailed] = useState(false)
  // Only one row is expanded at a time
  const [openId, setOpenId] = useState<string | null>(null)
  useEffect(() => {
    if (!user) return
    const userId = user.id

    async function init() {
      // YYYY-MM-DD in San Diego time, comparable with event_date
      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' })

      const [eventRows, checkins, feedback] = await Promise.all([
        supabase
          .from('events')
          .select('id, slug, name, thumbnail_url, event_date, active_end, description, category')
          // Admins can read drafts, but this is the members' list
          .eq('is_public', true)
          // An event with no date can't be placed in the list
          .not('event_date', 'is', null)
          .order('event_date', { ascending: false }),
        supabase
          .from('checkins')
          .select('event_id, points_awarded, bonus_points')
          .eq('user_id', userId),
        supabase.from('feedback').select('event_id').eq('user_id', userId),
      ])

      if (eventRows.error || checkins.error || feedback.error) {
        setFailed(true)
        return
      }

      // Same total as the dashboard: base points plus any streak bonus
      const earnedByEvent = new Map(
        checkins.data.map((row) => [row.event_id, row.points_awarded + row.bonus_points]),
      )

      const sentEvents = new Set(feedback.data.map((row) => row.event_id))

      const now = new Date()
      setEvents(
        eventRows.data.map(({ active_end, ...event }) => {
          const attended = earnedByEvent.has(event.id)
          const closes = feedbackClosesAt({ event_date: event.event_date, active_end })
          return {
            ...event,
            attended,
            upcoming: !attended && isUpcoming({ event_date: event.event_date, active_end }, today, now),
            earned: earnedByEvent.get(event.id) ?? 0,
            feedbackSent: sentEvents.has(event.id),
            feedbackClosesAt: closes,
            feedbackOpen: closes !== null && now < closes,
          }
        }),
      )
    }

    init()
  }, [user])

  if (failed) {
    return (
      <p role="alert" className="py-16 text-center text-xs">
        Couldn&apos;t load events. Please refresh to try again.
      </p>
    )
  }

  if (!events) {
    return <p className="py-16 text-center text-xs">Loading...</p>
  }

  if (events.length === 0) {
    return <p className="py-16 text-center text-xs">No events yet.</p>
  }

  return (
    <ul className="flex flex-col">
      {events.map((event, i) => (
        <EventRow
          key={event.id}
          event={event}
          first={i === 0}
          open={openId === event.id}
          onToggle={() => setOpenId(openId === event.id ? null : event.id)}
          showFlyer={seen}
        />
      ))}
    </ul>
  )
}

function EventRow({
  event,
  first,
  open,
  onToggle,
  showFlyer,
}: {
  event: EventItem
  first: boolean
  open: boolean
  onToggle: () => void
  showFlyer: boolean
}) {
  const panelId = `event-panel-${event.id}`
  // event_date is date-only, which parses as UTC midnight
  const date = new Date(event.event_date)
  const month = date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })
  const day = date.getUTCDate()
  const text = event.attended ? 'text-white' : 'text-white/70'
  const canSend = event.attended && !event.feedbackSent && event.feedbackOpen
  // Nothing to say once it's sent
  const deadline =
    event.attended && !event.feedbackSent
      ? event.feedbackOpen
        ? `Feedback closes ${formatDeadline(event.feedbackClosesAt!)}`
        : 'Feedback closed'
      : null

  return (
    // Rows overlap by 1px so neighbours share a border; attended rows sit on top so their brighter border wins
    <li
      className={`relative border ${first ? '' : '-mt-px'} ${event.attended ? 'z-10 border-white' : 'border-white/70'}`}
    >
      {/* 15px padding makes a one-line row 60px, and lets a wrapped title grow it by just the extra line */}
      <div className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-[15px]">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex min-w-0 flex-1 cursor-pointer items-start gap-4 text-left"
        >
          {/* The month's smaller text sits lower in its line, so nudge it up to meet the top of the title */}
          <span className="-mt-[1.25px] flex w-7 shrink-0 flex-col items-center gap-[2px] text-center leading-[14px]">
            <span className={`text-[12px] ${text}`}>{month}</span>
            <span className={`text-[18px] ${text}`}>{day}</span>
          </span>

          <span className="flex min-w-0 flex-col gap-[2px]">
            <span className="flex items-center gap-2">
              <span className={`${open ? 'min-w-0 break-words' : 'truncate'} text-[18px] leading-[18px] ${text}`}>
                {event.name}
              </span>
              {/* The icon points left; rotate to point down when closed, up when open */}
              <ChevronIcon
                className={`block shrink-0 transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-90' : '-rotate-90'} ${event.attended ? '' : 'opacity-70'}`}
              />
            </span>
            <span className="text-[10px] leading-[10px] text-white/70">
              {event.attended ? `+${event.earned} pts` : event.upcoming ? 'Upcoming' : 'Missed'}
              {/* The closing time gets its own line: it doesn't fit beside the points and the button */}
              {deadline && (canSend ? <span className="mt-[2px] block">{deadline}</span> : ` · ${deadline}`)}
            </span>
          </span>
        </button>

        {event.attended && event.feedbackSent && (
          <span className="flex h-[30px] shrink-0 items-center gap-[5.5px] border border-white px-3 text-[13px] leading-[14px]">
            Sent
            <CheckIcon className="block" />
          </span>
        )}

        {canSend && (
          <Link
            href={`/events/${event.slug}/feedback`}
            className="flex h-[30px] shrink-0 items-center justify-center bg-white px-3 text-[13px] leading-none text-black hover:bg-neutral-200"
          >
            Feedback
          </Link>
        )}
      </div>

      {/* Animating grid rows 0fr -> 1fr lets the panel expand to its natural height */}
      <div
        id={panelId}
        inert={!open}
        className={`grid transition-[grid-template-rows] duration-300 motion-reduce:transition-none ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
      >
        <div className="overflow-hidden">
          <div className="flex items-start gap-4 px-4 pb-4">
            {showFlyer && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={event.thumbnail_url || '/GraphicHolder.png'}
                alt={event.name}
                className="block h-[163px] w-[131px] shrink-0 border border-white object-cover"
              />
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <CategoryBadge category={event.category} dimmed={!event.attended} />
              {event.description && <p className={`text-[12px] leading-normal ${text}`}>{event.description}</p>}
            </div>
          </div>
        </div>
      </div>
    </li>
  )
}
