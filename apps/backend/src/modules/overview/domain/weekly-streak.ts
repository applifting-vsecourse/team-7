import { shiftDay, weekStartOf } from "@/shared/domain/local-calendar";

/**
 * Weeks in a row with at least one completed training (US-007). One empty week
 * is tolerated, two in a row break the streak; the running week only counts once
 * it has a training. Computed from history, so undo or deletion never corrupts it.
 */
export function weeklyStreak(completedDays: string[], weekStart: string) {
  const weeks = new Set(completedDays.map(weekStartOf));
  const oldest = [...weeks].sort()[0] ?? weekStart;
  const lastWeek = shiftDay(weekStart, -7);
  let count = weeks.has(weekStart) ? 1 : 0;
  let gap = 0;
  for (
    let week = lastWeek;
    week >= oldest && gap < 2;
    week = shiftDay(week, -7)
  ) {
    if (weeks.has(week)) {
      count++;
      gap = 0;
    } else gap++;
  }
  return {
    weeks: count,
    // The pause matters only until the handler trains this week.
    paused: count > 0 && !weeks.has(weekStart) && !weeks.has(lastWeek),
  };
}
