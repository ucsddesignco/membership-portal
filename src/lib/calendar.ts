// A link that opens Google Calendar with the event filled in.
// The event's check-in window (active_start to active_end) is used as its time;
// without both, it becomes an all-day entry on event_date (YYYY-MM-DD).
export function googleCalendarUrl(event: {
  name: string;
  event_date: string;
  active_start: string | null;
  active_end: string | null;
  description: string | null;
}): string {
  const params = new URLSearchParams({ action: "TEMPLATE", text: event.name });

  if (event.active_start && event.active_end) {
    params.set("dates", `${timestamp(event.active_start)}/${timestamp(event.active_end)}`);
  } else {
    // An all-day entry ends on the following day
    const next = new Date(event.event_date);
    next.setUTCDate(next.getUTCDate() + 1);
    params.set("dates", `${day(event.event_date)}/${day(next.toISOString().slice(0, 10))}`);
  }

  if (event.description) params.set("details", event.description);

  return `https://calendar.google.com/calendar/render?${params}`;
}

// 2027-01-05T18:00:00+00:00 -> 20270105T180000Z
function timestamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, "");
}

// 2027-01-05 -> 20270105
function day(date: string): string {
  return date.replaceAll("-", "");
}
