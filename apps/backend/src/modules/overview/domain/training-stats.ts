import {
  isThisWeek,
  type LocalCalendar,
  shiftDay,
} from "@/shared/domain/local-calendar";

export type TrainingRecord = {
  startsAt: Date;
  completedAt: Date | null;
  durationMinutes: number;
  rating: number | null;
  successfulAttempts?: number | null;
  totalAttempts?: number | null;
};

const average = (ratings: number[]) =>
  ratings.length
    ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
    : null;

/** Calculate weighted success from individual results or grouped totals. */
export function successRate(
  entries: Pick<TrainingRecord, "successfulAttempts" | "totalAttempts">[],
): number | null {
  let successful = 0;
  let attempts = 0;
  for (const { successfulAttempts, totalAttempts } of entries) {
    if (
      successfulAttempts == null ||
      totalAttempts == null ||
      totalAttempts <= 0
    )
      continue;
    successful += successfulAttempts;
    attempts += totalAttempts;
  }
  return attempts ? successful / attempts : null;
}

/**
 * The overview's weekly statistics. Expects completions from the 42-day window
 * and open trainings planned this week; exact local days are checked here.
 */
export function trainingStats(
  records: TrainingRecord[],
  calendar: LocalCalendar,
) {
  const { dayOf, today, streakStart, weekStart, weekEnd } = calendar;
  const completed = records.flatMap((record) => {
    if (!record.completedAt) return [];
    const day = dayOf(record.completedAt);
    return day >= streakStart && day <= today ? [{ ...record, day }] : [];
  });
  const thisWeek = completed.filter(({ day }) => isThisWeek(calendar, day));
  const trainingDays = new Set(completed.map(({ day }) => day));
  let streakDays = 0;
  // A fixed 42-day window keeps long streaks bounded without a weekly reset.
  // Yesterday's streak stays active until the handler has a chance to train today.
  let streakDay = trainingDays.has(today) ? today : shiftDay(today, -1);
  while (trainingDays.has(streakDay)) {
    streakDays++;
    streakDay = shiftDay(streakDay, -1);
  }
  const satisfactionHistory = Array.from({ length: 6 }, (_, index) => {
    const start = shiftDay(weekStart, (index - 5) * 7);
    const end = shiftDay(start, 7);
    const ratings = completed.flatMap(({ day, rating }) =>
      day >= start && day < end && rating !== null ? [rating] : [],
    );
    return { weekStart: start, rating: average(ratings) };
  }).filter(
    (week): week is { weekStart: string; rating: number } =>
      week.rating !== null,
  );
  const successHistory = Array.from({ length: 6 }, (_, index) => {
    const start = shiftDay(weekStart, (index - 5) * 7);
    const end = shiftDay(start, 7);
    return {
      weekStart: start,
      successRate: successRate(
        completed.filter(({ day }) => day >= start && day < end),
      ),
    };
  });
  return {
    weekStart,
    weekEnd,
    completedExercises: thisWeek.length,
    // Events belong to the day they were completed, as in the calendar API.
    plannedExercises:
      thisWeek.length +
      records.filter(
        (record) =>
          !record.completedAt && isThisWeek(calendar, dayOf(record.startsAt)),
      ).length,
    streakDays,
    trainingMinutes: thisWeek.reduce(
      (sum, record) => sum + record.durationMinutes,
      0,
    ),
    satisfaction: average(
      thisWeek.flatMap(({ rating }) => (rating === null ? [] : [rating])),
    ),
    satisfactionHistory,
    successRate: successRate(thisWeek),
    successHistory,
  };
}
