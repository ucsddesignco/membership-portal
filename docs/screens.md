# Screens

The screens in the app and how you move between them. Any change to a screen or to navigation updates this file in the same PR, using these names.

## Map

`/auth/callback` is a redirect, not a screen. Old `/events` links redirect to the same page under `/attendance/events`.

```mermaid
flowchart TD
  qr(["Event QR code"])
  google(["Google sign-in"])
  callback{{"/auth/callback (redirect)"}}

  landing["Landing"]
  privacy["Privacy"]
  signin["Sign-in"]
  checkin["Check-in"]
  success["Check-in success"]
  dashboard["Dashboard"]
  events["Events"]
  feedback["Feedback form"]
  menu["Side menu"]
  admin["Admin (by URL only)"]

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
  feedback -->|"not attended or already sent"| events
  feedback -->|signed out or not ucsd.edu| signin
  feedback -->|logo| dashboard
  events -->|logo| dashboard

  dashboard -->|menu button| menu
  events -->|menu button| menu
  feedback -->|menu button| menu
  menu -->|Dashboard link| dashboard
  menu -->|Events link| events

  admin -->|signed out or log out| signin
```

## Screens

| Name | Type | Route | Component file (under `src/app/`) | Who sees it | States | Status |
| --- | --- | --- | --- | --- | --- | --- |
| Landing | page | `/` | `page.tsx` | Anyone | One state | live |
| Sign-in | page | `/attendance/login` | `attendance/login/page.tsx` | Anyone | Google button; also a password form in local development (with its own signing-in and error states) | live |
| Check-in | page | `/attendance/e/[slug]` | `attendance/e/[slug]/page.tsx`, `CheckinButton.tsx` | Anyone with the event link | Event not found; loading; load error with Try again; signed out; ready; checking in; error (not started, ended, already checked in, account not allowed, other) | live |
| Check-in success | takeover | same as Check-in | `attendance/e/[slug]/ThanksForAttending.tsx` | Signed-in member who has checked in to this event | Streak count (only with a bonus); points counting up; streak bonus (only with a bonus); done, with Go to Dashboard | live |
| Dashboard | panel | `/attendance/dashboard` | `attendance/dashboard/DashboardPanel.tsx` | Signed-in `@ucsd.edu` member (any signed-in user in local development) | Loading; points and events attended; load error; after sending feedback, a +20pts that flies into the total and the points counting up from the old total | live |
| Events | panel | `/attendance/events` | `attendance/events/EventList.tsx` | Same as Dashboard | Loading; load error; no events; list, where each row is Upcoming, Missed or points earned, can be expanded (one at a time; a cut-off title then wraps to show in full, and a GBM or Social badge shows above the description), and if attended shows Feedback or Sent | live |
| Feedback form | page | `/attendance/events/[slug]/feedback` | `attendance/events/[slug]/feedback/page.tsx`, `FeedbackForm.tsx` | Signed-in `@ucsd.edu` member who attended and has not sent feedback | Event not found; loading; load error with Try again; form (submit disabled until the required answers are filled); sending; send error | live |
| Side menu | drawer | none | `Header.tsx` | Anyone on Dashboard, Events or Feedback form | Closed; open | live |
| Privacy | page | `/privacy` | `privacy/page.tsx` | Anyone | One state | live |
| Admin | page | `/attendance/admin` | `attendance/admin/page.tsx` | Member with `is_admin`; nothing links to it, so open it by URL | Loading; not an admin or load error; Overview, Members and Events tabs; event form (new or edit) with save errors; log-out error; delete refused when the event has check-ins | live |

## How navigation works

- **QR code to check-in:** QR code → Check-in (signed out) → Google sign-in → `/auth/callback?next=/attendance/e/[slug]` → Check-in (ready) → Check in → Check-in success. A member who is already signed in starts at ready. The QR codes are made outside this repo.
- **Sign-in:** the same Google flow, with `next=/attendance/dashboard`. `/auth/callback` goes to the Dashboard when `next` is missing.
- **Reloading Check-in** after checking in shows Check-in success again.
- **Swiping:** Dashboard and Events sit side by side in `(portal)/PortalShell.tsx`, in the order set by `(portal)/portalPages.ts`. Swiping updates the URL, and Back and Forward move between them. While the screens are moving, dots at the bottom show which one you're on, then fade.
- **Side menu:** opened and closed with the menu button. It also closes with Escape, a tap outside, a horizontal swipe, or choosing a link. The link for the current section only closes the menu. On the Feedback form, Events counts as current, so use Back to reach Events.
- **Logo:** goes to the Dashboard from Dashboard, Events and Feedback form.

## Unused routes

Nothing in the live screens links to these.

| Route | Component file | Note |
| --- | --- | --- |
| `/LogIn` | `src/app/LogIn/page.tsx` | Old mock-up with inputs that do nothing. Its "sign up" link goes to `/SignUp`, which does not exist. |

Folders starting with `_` (`_EditProfile`, `_JoinUs`, `_Login`, `_SignUp`) are private to Next.js, so they have no route.

## Types

| Type | Meaning |
| --- | --- |
| page | A screen with its own route that you navigate to. |
| panel | A screen with its own route that sits beside another inside a shared shell, so you can also swipe to it. |
| takeover | A full-screen layer that covers the current page without changing the route. |
| drawer | A panel of controls that slides in from the edge, over the current screen. |
| state | A condition of one screen, such as loading or error. It is not a screen of its own. |
