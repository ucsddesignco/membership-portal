import type { AdminData } from '@/lib/admin';
import { badgeLabel } from '@/lib/events';
import CopyLink from './CopyLink';
import { dateTime } from './fetch';

// The line under an event's name, the same in the events list and on the event page
export default function EventMeta({ event, className = '' }: {
  event: AdminData['events'][number];
  className?: string;
}) {
  return (
    <div className={`text-xs tracking-[0.06em] break-words text-[#888] ${className}`}>
      <span>{badgeLabel(event.category) ?? 'no event type'} · {dateTime(event.active_start)} · {event.points} points · /e/{event.slug}</span>
      {/* Above the list row's click area. Inline, so it follows the last word when the line wraps. */}
      <span className="relative z-[2] ml-1 inline-flex align-middle">
        <CopyLink slug={event.slug} isPublic={event.is_public} />
      </span>
    </div>
  );
}
