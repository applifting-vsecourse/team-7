import { type LocalCalendar, shiftDay } from "@/shared/domain/local-calendar";

export type MonthRecord = {
  exercise: { id: string; name: string } | null;
  completedAt: Date | null;
  successfulAttempts: number | null;
  totalAttempts: number | null;
};

/** The recap is offered in the first week of a month, about the last month. */
const SHOWN_DAYS = 7;

const monthStart = (day: string) => `${day.slice(0, 7)}-01`;

/**
 * US-012: the month a recap is about (`YYYY-MM-01`) and the one before it, or
 * null after the first week of the month.
 */
export function recapMonth({ today }: LocalCalendar) {
  if (Number(today.slice(8)) > SHOWN_DAYS) return null;
  const month = monthStart(shiftDay(monthStart(today), -1));
  return { month, previous: monthStart(shiftDay(month, -1)) };
}

/**
 * Sums up a month from completions in it and the month before. Null when the
 * month had no completed training.
 */
export function monthlyRecap(
  records: MonthRecord[],
  { month, previous }: { month: string; previous: string },
  dayOf: (date: Date) => string,
) {
  const days = records.map((record) => dayOf(record.completedAt!));
  const inMonth = records.filter((_, index) =>
    days[index]!.startsWith(month.slice(0, 7)),
  );
  if (inMonth.length === 0) return null;
  const length = Number(shiftDay(monthStart(shiftDay(month, 31)), -1).slice(8));
  const perDay = Array.from({ length }, () => 0);
  for (const day of days.filter((day) => day.startsWith(month.slice(0, 7))))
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
    previousCompleted: days.filter((day) =>
      day.startsWith(previous.slice(0, 7)),
    ).length,
    bestDay: shiftDay(month, perDay.indexOf(best)),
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
