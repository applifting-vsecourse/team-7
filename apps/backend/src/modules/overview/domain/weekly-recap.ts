import { type LocalCalendar, shiftDay } from "@/shared/domain/local-calendar";

export type RecapRecord = {
  dogId: string;
  dog: { id: string; name: string };
  exerciseId: string | null;
  exercise: { id: string; name: string } | null;
  completedAt: Date | null;
  durationMinutes: number;
  successfulAttempts: number | null;
  totalAttempts: number | null;
};

/** Earlier measured sessions the recap week is compared with. */
const BASELINE = 3;

/**
 * US-011: the week a recap is about: always the last finished week (Monday to
 * Sunday before this one). `weeklyRecap` drops it when that week had no
 * completed training.
 */
export function recapWeekStart({ weekStart }: LocalCalendar) {
  return shiftDay(weekStart, -7);
}

const rate = (records: RecapRecord[]) =>
  records.reduce((sum, record) => sum + (record.successfulAttempts ?? 0), 0) /
  records.reduce((sum, record) => sum + record.totalAttempts!, 0);
const points = (value: number) => Math.round(value * 100);

/**
 * Sums up the recap week from completions up to its end, oldest first, and
 * counts what is already planned per day of the following week. Null when the
 * week had no completed training: there is nothing to celebrate.
 */
export function weeklyRecap(
  records: RecapRecord[],
  plannedDays: string[],
  weekStart: string,
  dayOf: (date: Date) => string,
) {
  const weekEnd = shiftDay(weekStart, 6);
  const day = (record: RecapRecord) => dayOf(record.completedAt!);
  const week = records.filter(
    (record) => day(record) >= weekStart && day(record) <= weekEnd,
  );
  if (week.length === 0) return null;

  // Biggest improvement of one dog in one exercise: the week's measured
  // sessions against the last few measured before it. Only a gain counts.
  let biggestGain: {
    dog: { id: string; name: string };
    exercise: { id: string; name: string };
    delta: number;
  } | null = null;
  const measured = (record: RecapRecord) =>
    record.exercise !== null && Boolean(record.totalAttempts);
  for (const key of new Set(
    week
      .filter(measured)
      .map((record) => `${record.dogId}:${record.exerciseId}`),
  )) {
    const same = records.filter(
      (record) =>
        measured(record) && `${record.dogId}:${record.exerciseId}` === key,
    );
    const now = same.filter((record) => day(record) >= weekStart);
    const before = same
      .filter((record) => day(record) < weekStart)
      .slice(-BASELINE);
    if (before.length === 0) continue;
    const delta = points(rate(now)) - points(rate(before));
    if (delta > 0 && delta > (biggestGain?.delta ?? 0)) {
      biggestGain = { dog: now[0]!.dog, exercise: now[0]!.exercise!, delta };
    }
  }

  const nextWeek = shiftDay(weekStart, 7);
  return {
    weekStart,
    weekEnd,
    completed: week.length,
    // US-019: completions per day, Monday first, for the week's day row.
    perDay: Array.from(
      { length: 7 },
      (_, index) =>
        week.filter((record) => day(record) === shiftDay(weekStart, index))
          .length,
    ),
    minutes: week.reduce((sum, record) => sum + record.durationMinutes, 0),
    dogs: [
      ...new Map(week.map((record) => [record.dog.id, record.dog])).values(),
    ],
    biggestGain,
    nextWeek: {
      weekStart: nextWeek,
      planned: Array.from(
        { length: 7 },
        (_, index) =>
          plannedDays.filter((planned) => planned === shiftDay(nextWeek, index))
            .length,
      ),
    },
  };
}
