import { shiftDay } from "@/shared/domain/local-calendar";

export type MonthRecord = {
  exercise: { id: string; name: string } | null;
  completedAt: Date | null;
  successfulAttempts: number | null;
  totalAttempts: number | null;
};

/** `YYYY-MM-01` of the month a `YYYY-MM-DD` day falls in. */
export const monthStart = (day: string) => `${day.slice(0, 7)}-01`;

/** The month before, as `YYYY-MM-01`. */
export const previousMonth = (month: string) => monthStart(shiftDay(month, -1));

/** Days in the month of `YYYY-MM-01`. */
export const monthLength = (month: string) =>
  Number(shiftDay(monthStart(shiftDay(month, 31)), -1).slice(8));

/**
 * US-012 / US-017: one month in numbers from completions in it and the month
 * before (`month` = `YYYY-MM-01`). An empty month still answers, with zeros,
 * so its calendar can be shown.
 */
export function monthlyRecap(
  records: MonthRecord[],
  month: string,
  dayOf: (date: Date) => string,
) {
  const key = month.slice(0, 7);
  const previousKey = previousMonth(month).slice(0, 7);
  const days = records.map((record) => dayOf(record.completedAt!));
  const inMonth = records.filter((_, index) => days[index]!.startsWith(key));
  const perDay = Array.from({ length: monthLength(month) }, () => 0);
  for (const day of days.filter((day) => day.startsWith(key)))
    perDay[Number(day.slice(8)) - 1]!++;
  const best = Math.max(...perDay);
  const counts = new Map<string, { id: string; name: string; count: number }>();
  for (const { exercise } of inMonth) {
    if (!exercise) continue;
    const item = counts.get(exercise.id) ?? { ...exercise, count: 0 };
    item.count++;
    counts.set(exercise.id, item);
  }
  const measured = inMonth.filter((record) => record.totalAttempts);
  const attempts = measured.reduce(
    (sum, record) => sum + record.totalAttempts!,
    0,
  );
  return {
    month,
    perDay,
    completed: inMonth.length,
    activeDays: perDay.filter(Boolean).length,
    previousCompleted: days.filter((day) => day.startsWith(previousKey)).length,
    bestDay: best > 0 ? shiftDay(month, perDay.indexOf(best)) : null,
    topExercise:
      [...counts.values()].toSorted((a, b) => b.count - a.count)[0] ?? null,
    successRate: attempts
      ? measured.reduce(
          (sum, record) => sum + (record.successfulAttempts ?? 0),
          0,
        ) / attempts
      : null,
  };
}
