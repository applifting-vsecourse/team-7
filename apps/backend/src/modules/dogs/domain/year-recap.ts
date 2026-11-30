import { shiftDay, weekStartOf } from "@/shared/domain/local-calendar";

export type YearRecord = {
  exercise: { id: string; name: string } | null;
  completedAt: Date;
  durationMinutes: number;
  successfulAttempts: number | null;
  totalAttempts: number | null;
};

/** Fewer trainings than this make a thin story; the recap is not offered. */
export const MIN_TRAININGS = 20;
const WINDOW = 3;

const rate = (records: YearRecord[]) =>
  records.reduce((sum, record) => sum + (record.successfulAttempts ?? 0), 0) /
  records.reduce((sum, record) => sum + record.totalAttempts!, 0);

/**
 * US-016: which year a recap is about, or null. From 1 December it is the
 * current year, through January the year that just ended.
 */
export function recapYear(today: string) {
  const [year, month] = today.split("-").map(Number) as [number, number];
  if (month === 12) return year;
  if (month === 1) return year - 1;
  return null;
}

/**
 * A dog's year from its completions in that year (oldest first) and the goals
 * it completed in it. Null with fewer than MIN_TRAININGS trainings.
 */
export function yearRecap(
  year: number,
  records: YearRecord[],
  goals: { id: string; name: string; completedAt: Date }[],
  local: { dayOf: (date: Date) => string; hourOf: (date: Date) => number },
) {
  const inYear = records.filter((record) =>
    local.dayOf(record.completedAt).startsWith(`${year}-`),
  );
  if (inYear.length < MIN_TRAININGS) return null;
  const days = inYear.map((record) => local.dayOf(record.completedAt));

  const perMonth = Array.from({ length: 12 }, () => 0);
  for (const day of days) perMonth[Number(day.slice(5, 7)) - 1]!++;

  const byExercise = new Map<string, YearRecord[]>();
  for (const record of inYear) {
    if (!record.exercise) continue;
    byExercise.set(record.exercise.id, [
      ...(byExercise.get(record.exercise.id) ?? []),
      record,
    ]);
  }
  const topExercises = [...byExercise.values()]
    .map((items) => ({ ...items[0]!.exercise!, count: items.length }))
    .toSorted((a, b) => b.count - a.count)
    .slice(0, 3);

  // The biggest leap: first vs last measured sessions of one exercise.
  let biggestLeap: {
    exercise: { id: string; name: string };
    from: number;
    to: number;
  } | null = null;
  for (const items of byExercise.values()) {
    const measured = items.filter((record) => record.totalAttempts);
    if (measured.length < WINDOW * 2) continue;
    const from = Math.round(rate(measured.slice(0, WINDOW)) * 100);
    const to = Math.round(rate(measured.slice(-WINDOW)) * 100);
    if (
      to > from &&
      to - from > (biggestLeap ? biggestLeap.to - biggestLeap.from : 0)
    )
      biggestLeap = { exercise: items[0]!.exercise!, from, to };
  }

  // Longest run of consecutive weeks with at least one training.
  const weeks = [...new Set(days.map(weekStartOf))].toSorted();
  let longestStreakWeeks = 0;
  let run = 0;
  weeks.forEach((week, index) => {
    run = index > 0 && shiftDay(weeks[index - 1]!, 7) === week ? run + 1 : 1;
    longestStreakWeeks = Math.max(longestStreakWeeks, run);
  });

  // A playful handler type from when they train.
  const hours = inYear.map((record) => local.hourOf(record.completedAt));
  const share = (count: number) => Math.round((count / inYear.length) * 100);
  const early = share(hours.filter((hour) => hour < 9).length);
  const evening = share(hours.filter((hour) => hour >= 18).length);
  const weekend = share(
    days.filter((day) => [0, 6].includes(new Date(day).getUTCDay())).length,
  );
  const handlerType =
    early >= 40
      ? { kind: "early" as const, share: early }
      : evening >= 40
        ? { kind: "evening" as const, share: evening }
        : weekend >= 50
          ? { kind: "weekend" as const, share: weekend }
          : { kind: "steady" as const, share: share(new Set(days).size) };

  return {
    year,
    trainings: inYear.length,
    minutes: inYear.reduce((sum, record) => sum + record.durationMinutes, 0),
    perMonth,
    topExercises,
    biggestLeap,
    longestStreakWeeks,
    handlerType,
    goals: goals
      .filter(({ completedAt }) =>
        local.dayOf(completedAt).startsWith(`${year}-`),
      )
      .map(({ id, name, completedAt }) => ({
        id,
        name,
        completedAt: completedAt.toISOString(),
      })),
  };
}
