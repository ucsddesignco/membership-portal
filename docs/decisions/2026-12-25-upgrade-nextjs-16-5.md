# Upgrade Next.js to 16.5.3
Status: accepted
Context: Next.js 16.2.6 is affected by published security advisories.
Decision: Pin `next` and `eslint-config-next` to 16.5.3, the latest stable release. Redirect with `useRouter().push()` on the dashboard, because the newer lint rules flag `window.location.href` for internal pages.
Consequences: `agentRules` and `experimental.agentUpgrade` are off in `next.config.ts`, so `next dev` no longer edits `AGENTS.md`. That also turns off Next.js upgrade reminders, so check for security updates with `pnpm audit`. The Next.js note in `AGENTS.md` stays as ordinary text. Use the router, not `window.location.href`, for internal navigation.
