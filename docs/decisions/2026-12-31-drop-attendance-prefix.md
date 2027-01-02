# Drop the /attendance URL prefix
Status: accepted
Context: the site is already served from the attendance subdomain, so `/attendance/...` repeated the word in every URL. Replaces `2026-12-31-events-under-attendance.md`.
Decision: pages live at the root: `/e/[slug]`, `/dashboard`, `/events`, `/events/[slug]/feedback`, `/login` and `/admin`. `next.config.ts` redirects every `/attendance/...` path to the same path without the prefix, keeping query values, with a temporary (307) redirect. The unused `/LogIn` mock-up is removed, because it clashes with `/login` on case-insensitive file systems.
Consequences: keep the redirect for as long as printed QR codes or shared `/attendance` links may be used. Make new QR codes with `/e/[slug]`. Don't add pages under `/attendance`; they would be redirected away.
