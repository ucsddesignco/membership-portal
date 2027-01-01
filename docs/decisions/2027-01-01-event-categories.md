# Event categories are fixed
Status: proposed
Context: The category was typed by hand, so a value such as "Workshop" left an event without a badge.
Decision:
- The admin form offers GBM or Social. `supabase/migrations/20261231000001_event_categories.sql` enforces it, and requires one on public events.
- The migration tidies existing rows first: capitalization, "Workshop" to GBM, and public events with none to GBM (Slime Social to Social).
Consequences: Adding a category means a new migration and a change to `EVENT_CATEGORIES`.
