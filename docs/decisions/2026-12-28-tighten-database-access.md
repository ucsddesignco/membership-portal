# Tighten database function and storage access
Status: accepted
Context: Supabase Security Advisor flagged `SECURITY DEFINER` functions that API users could execute, and a storage policy that let anyone list the thumbnail bucket.
Decision:
- Only the database and the server may execute `SECURITY DEFINER` functions in `public`. A database test enforces this.
- `event-thumbnails` stays public by URL. Only admins can list or read its object rows through the API.
- `allowed_email_domains` keeps row-level security with no policies.
Consequences: A new `SECURITY DEFINER` function must revoke `EXECUTE` from `public`, `anon` and `authenticated`. Don't put anything private in `event-thumbnails`.

Production: these migrations are not applied by merging. Apply the four `202612282*` files, then rerun Security Advisor.
