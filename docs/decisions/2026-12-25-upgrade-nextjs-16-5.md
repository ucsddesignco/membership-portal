# Upgrade Next.js to 16.5.3
Status: proposed
Context: Next.js 16.2.6 is affected by published security advisories.
Decision: Pin `next` and `eslint-config-next` to 16.5.3, the latest stable release. Redirect with `useRouter().push()` on the dashboard, because the newer lint rules flag `window.location.href` for internal pages.
Consequences: `next dev` now rewrites the Next.js blocks in `AGENTS.md`. This change does not commit that rewrite; the team still has to choose between committing it and turning it off with `agentRules` and `experimental.agentUpgrade` in `next.config.ts`. Use the router, not `window.location.href`, for internal navigation.
