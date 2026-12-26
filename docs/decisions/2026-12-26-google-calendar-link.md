# Add events to calendars with a Google Calendar link
Status: proposed
Context: upcoming events on the Events page need an "add to calendar" button. Members sign in with Google.
Decision: the button opens a pre-filled Google Calendar event in a new tab (`src/lib/calendar.ts`). The check-in window (`active_start` to `active_end`) is used as the event time; without both, the entry is all day.
Consequences: no new dependency or server route. Apple and Outlook calendars aren't covered; an `.ics` download would cover them. If the check-in window differs from the real event time, the entry is off by the same amount. Google's link format has no official documentation that we rely on, so it could change.
