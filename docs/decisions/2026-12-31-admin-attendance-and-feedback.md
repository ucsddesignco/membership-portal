# Admin page shows attendance and feedback
Status: proposed
Context: The board wants turnout and retention over time, who came to each event, and what people said about it, without exporting from Supabase.
Decision:
- `GET /api/admin` also returns every check-in (member, event, time) and every feedback answer without the member who wrote it. It still requires `profiles.is_admin`.
- The charts are worked out in the browser (`src/lib/adminStats.ts`). Quarters come from the event date: fall from September 1, winter January 1 to March 22, spring the rest.
- Retention rate is the share of people who came to 2 or more events, out of those who came to at least one in the period.
Consequences: No database change. Written answers can still identify someone by what they say, or when an event has very few responses. The whole history is loaded at once, which is fine at club size.
