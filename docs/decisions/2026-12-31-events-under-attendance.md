# Move the events pages under /attendance
Status: replaced by 2026-12-31-drop-attendance-prefix.md
Context: the dashboard, check-in, sign-in and admin pages all sit under `/attendance`, but the events list and feedback form were at `/events`.
Decision: the events list is at `/attendance/events` and the feedback form at `/attendance/events/[slug]/feedback`. `next.config.ts` redirects the old `/events` links with a temporary (307) redirect, so browsers don't cache it if the URLs change again. Check-in links (`/attendance/e/[slug]`) are unchanged, so existing QR codes keep working.
Consequences: put new attendance pages under `/attendance`, and link to `/attendance/events`, not `/events`. Keep the redirect while old links may still be in use.
