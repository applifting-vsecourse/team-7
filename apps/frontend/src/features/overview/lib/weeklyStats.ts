import type { WeeklyStatsData } from "@/features/overview/api/overviewQueryOptions";

export function weeklySatisfactionChange(data: WeeklyStatsData) {
  const currentIndex = data.satisfactionHistory.findIndex(
    (week) => week.weekStart === data.weekStart,
  );
  const previousWeek = data.satisfactionHistory[currentIndex - 1];
  const previousRating =
    previousWeek &&
    Date.parse(data.weekStart) - Date.parse(previousWeek.weekStart) ===
      7 * 86400000
      ? previousWeek.rating
      : undefined;
  return previousRating === undefined || data.satisfaction === null
    ? null
    : data.satisfaction - previousRating;
}
