# Event categories are fixed
Status: proposed
Context: The category was typed by hand, so an unexpected value left an event without a badge.
Decision:
- The admin form offers GBM, Social or Workshop. `supabase/migrations/20261231000001_event_categories.sql` enforces it, and requires one on public events.
- The migration tidies existing rows first: capitalization, and public events with none: Slime Social to Social, Futureproofing Your Career and Intro to Design to Workshop, the rest to GBM.
Consequences: Adding a category means a new migration and a change to `EVENT_CATEGORIES`.
