# Sign-in uses the PKCE flow
Status: proposed
Context: The browser client used supabase-js's default implicit flow. Supabase recommends PKCE.
Decision:
- `src/lib/supabaseClient.ts` sets `flowType: 'pkce'`.
- `/auth/callback` is a page instead of a server route, because the code verifier needed to finish sign-in is kept in the browser.
Consequences: Sign-in has to finish in the same browser and on the same site address it started on, so every address the app signs in from (including previews) must be in Supabase's redirect URLs.
