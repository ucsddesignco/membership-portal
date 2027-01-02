// True for an event that hasn't happened yet, or whose check-in is still open.
// `today` and `event_date` are YYYY-MM-DD in San Diego time.
export function isUpcoming(
  event: { event_date: string; active_end: string | null },
  today: string,
  now: Date,
): boolean {
  if (event.event_date > today) return true;
  return event.active_end !== null && new Date(event.active_end).getTime() > now.getTime();
}

// A new one also needs a migration that adds it to the events_category_known constraint
export const EVENT_CATEGORIES = ["GBM", "Social", "Workshop"] as const;

// The badge for an event's category, or null if it has none of the known ones.
// Ignores case and stray spaces, for rows saved before the database limited the values.
export function badgeLabel(category: string | null): (typeof EVENT_CATEGORIES)[number] | null {
  const typed = category?.trim().toLowerCase();
  return EVENT_CATEGORIES.find((known) => known.toLowerCase() === typed) ?? null;
}

// Attendance points, streak bonuses, and points for sending event feedback
export function totalPoints(
  checkins: { points_awarded: number; bonus_points: number }[],
  feedback: { points_awarded: number }[],
): number {
  return (
    checkins.reduce((sum, row) => sum + row.points_awarded + row.bonus_points, 0) +
    feedback.reduce((sum, row) => sum + row.points_awarded, 0)
  );
}
