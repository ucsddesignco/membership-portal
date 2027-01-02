# Screens

The screens in the app and how you move between them. Any change to a screen or to navigation updates this file in the same PR, using these names.

## Map

`/auth/callback` only shows "Signing you in…" while it finishes sign-in, then moves on, so it is not a screen. Old `/attendance/...` links redirect to the same path without `/attendance`, and `/attendance` alone goes to Landing.

```mermaid
flowchart TD
  qr(["Event QR code"])
  google(["Google sign-in"])
  callback{{"/auth/callback (finishes sign-in)"}}

  landing["Landing"]
  privacy["Privacy"]
  signin["Sign-in"]
  checkin["Check-in"]
  success["Check-in success"]
  dashboard["Dashboard"]
  events["Events"]
  feedback["Feedback form"]
  menu["Side menu"]
  admin["Admin"]

  landing -->|Continue to Login| signin
  landing -->|Privacy Policy| privacy

  signin -->|Sign in with UCSD Google Account| google
  signin -->|local dev password| dashboard

  qr -->|opens the event link| checkin
  checkin -->|Sign in with UCSD Account| google
  checkin -->|local dev password: reload| checkin
  google --> callback
  callback -->|from Sign-in| dashboard
  callback -->|from Check-in| checkin

  checkin -->|Check in, or already checked in| success
  success -->|Go to Dashboard| dashboard

  dashboard -->|signed out or not ucsd.edu| signin

  dashboard <-->|swipe| events
  events -->|signed out or not ucsd.edu| signin
  events -->|Feedback button| feedback
  feedback -->|Back| events
  feedback -->|submitted| dashboard
  feedback -->|"not attended, already sent or closed"| events
  feedback -->|signed out or not ucsd.edu| signin
  feedback -->|logo| dashboard
  events -->|logo| dashboard

  dashboard -->|menu button| menu
  events -->|menu button| menu
  feedback -->|menu button| menu
  menu -->|Dashboard link| dashboard
  menu -->|Events link| events

  menu -->|"Admin link (admins only)"| admin
  menu -->|Privacy Policy link| privacy
  privacy -->|"Back to dashboard (signed in)"| dashboard
  privacy -->|"Back (signed out)"| landing
  admin -->|logo| dashboard
  admin -->|signed out or log out| signin
  admin -->|not an admin| dashboard
```

## Screens

| Name | Type | Route | Component file (under `src/app/`) | Who sees it | States | Status |
| --- | --- | --- | --- | --- | --- | --- |
| Landing | page | `/` | `page.tsx` | Anyone | One state | live |
| Sign-in | page | `/login` | `login/page.tsx` | Anyone | Google button; also a password form in local development (with its own signing-in and error states) | live |
| Check-in | page | `/e/[slug]` | `e/[slug]/page.tsx`, `CheckinButton.tsx` | Anyone with the event link | Event not found; loading; load error with Try again; signed out; ready; checking in; error (not started, ended, already checked in, account not allowed, other) | live |
| Check-in success | takeover | same as Check-in | `e/[slug]/ThanksForAttending.tsx` | Signed-in member who has checked in to this event | Streak count (only with a bonus); points counting up; streak bonus (only with a bonus); done, with Go to Dashboard | live |
| Dashboard | panel | `/dashboard` | `dashboard/DashboardPanel.tsx` | Signed-in `@ucsd.edu` member (any signed-in user in local development) | Loading; points and events attended; load error; after sending feedback, a +20pts that flies into the total and the points counting up from the old total | live |
| Events | panel | `/events` | `events/EventList.tsx` | Same as Dashboard | Loading; load error; no events; list, where each row is Upcoming, Missed or points earned, can be expanded (one at a time; a cut-off title then wraps to show in full, and a GBM, Social or Workshop badge shows above the description), and if attended shows Sent, or a Feedback button until 9 days after the event ends | live |
| Feedback form | page | `/events/[slug]/feedback` | `events/[slug]/feedback/page.tsx`, `FeedbackForm.tsx` | Signed-in `@ucsd.edu` member who attended and has not sent feedback, from when the event ends until the end of the 9th day after | Event not found; loading; load error with Try again; form (submit disabled until the required answers are filled); sending; send error | live |
| Side menu | drawer | none | `Header.tsx` | Anyone on Dashboard, Events or Feedback form | Closed; open | live |
| Privacy | page | `/privacy` | `privacy/page.tsx` | Anyone | One state | live |
| Admin | page | `/admin` | `admin/page.tsx` | Member with `is_admin`, from the Admin link in the Side menu. Others are sent to Dashboard, or to Sign-in if signed out | Loading; load error; Overview (four tiles that switch one panel: member, turnout and retention charts and an event timeline that also lists drafts with a pink dot, by quarter, school year or all years), Members tab (search; filter buttons that show what they are set to: attendance, last active, event, quarter joined and role; sorting either way by the name, events and points column titles; no matches), Events tab; each event in the list shows the same line as its page (category or "no event type", date, points, link and an icon button that copies the check-in link); new event form (entering the start or end fills the other, an hour and a half apart; the link name is lowercased and hyphenated as typed; the event graphic is dropped in or chosen from a file, previewed, and uploaded on save, with reading, uploading and failed upload states); event page (category or "no event type"; an icon button that copies the check-in link; upcoming, live or ended, with attendees and feedback tabs (answers only once 3 people have responded); event not found); edit screen with save errors and a delete confirmation, refused when the event has check-ins; new events are private until made public, which asks for confirmation; signed out while on the page (sign in button); log-out error | live |

## How navigation works

- **QR code to check-in:** QR code → Check-in (signed out) → Google sign-in → `/auth/callback?next=/e/[slug]` → Check-in (ready) → Check in → Check-in success. A member who is already signed in starts at ready. The QR codes are made outside this repo.
- **Sign-in:** the same Google flow, with `next=/dashboard`. `/auth/callback` goes to the Dashboard when `next` is missing.
- **Reloading Check-in** after checking in shows Check-in success again.
- **Swiping:** Dashboard and Events sit side by side in `(portal)/PortalShell.tsx`, in the order set by `(portal)/portalPages.ts`. Swiping updates the URL, and Back and Forward move between them. While the screens are moving, dots at the bottom show which one you're on, then fade.
- **Side menu:** opened and closed with the menu button. It also closes with Escape, a tap outside, a horizontal swipe, or choosing a link. The link for the current section only closes the menu. On the Feedback form, Events counts as current, so use Back to reach Events.
- **Privacy:** opened from Landing or the bottom of the Side menu. Its back link (`privacy/BackLink.tsx`) reads Back to dashboard when signed in, and Back, to Landing, when signed out.
- **Logo:** goes to the Dashboard from Dashboard, Events and Feedback form.

## Types

| Type | Meaning |
| --- | --- |
| page | A screen with its own route that you navigate to. |
| panel | A screen with its own route that sits beside another inside a shared shell, so you can also swipe to it. |
| takeover | A full-screen layer that covers the current page without changing the route. |
| drawer | A panel of controls that slides in from the edge, over the current screen. |
| state | A condition of one screen, such as loading or error. It is not a screen of its own. |
