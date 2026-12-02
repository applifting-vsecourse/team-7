import {
  isThisWeek,
  type LocalCalendar,
  shiftDay,
} from "@/shared/domain/local-calendar";

export type TrainingRecord = {
  dog: { id: string; name: string };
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

/**
 * The overview's weekly statistics. Expects completions from the 42-day window
 * and open trainings planned in it up to this week's end; exact local days are checked here.
 */
export function trainingStats(
  records: TrainingRecord[],
  calendar: LocalCalendar,
) {
  const { dayOf, today, streakStart, weekStart, weekEnd } = calendar;
  const openThisWeek = records.filter(
    (record) =>
      !record.completedAt && isThisWeek(calendar, dayOf(record.startsAt)),
  );
  const completed = records.flatMap((record) => {
    if (!record.completedAt) return [];
    const day = dayOf(record.completedAt);
    return day >= streakStart && day <= today ? [{ ...record, day }] : [];
  });
  const thisWeek = completed.filter(({ day }) => isThisWeek(calendar, day));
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
  const successRate = (entries: TrainingRecord[]) => {
    const measured = entries.filter(
      (entry) =>
        entry.successfulAttempts != null &&
        entry.totalAttempts != null &&
        entry.totalAttempts > 0,
    );
    const attempts = measured.reduce(
      (sum, entry) => sum + entry.totalAttempts!,
      0,
    );
    return attempts
      ? measured.reduce((sum, entry) => sum + entry.successfulAttempts!, 0) /
          attempts
      : null;
  };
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
  const planHistory = Array.from({ length: 6 }, (_, index) => {
    const start = shiftDay(weekStart, (index - 5) * 7);
    const end = shiftDay(start, 7);
    const inWeek = (day: string) => day >= start && day < end;
    const done = completed.filter(({ day }) => inWeek(day)).length;
    const planned =
      done +
      records.filter(
        (record) => !record.completedAt && inWeek(dayOf(record.startsAt)),
      ).length;
    return { weekStart: start, rate: planned ? done / planned : null };
  });
  return {
    weekStart,
    weekEnd,
    completedExercises: thisWeek.length,
    // Events belong to the day they were completed, as in the calendar API.
    plannedExercises: thisWeek.length + openThisWeek.length,
    dogProgress: dogProgress(thisWeek, openThisWeek),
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
    planHistory,
  };
}

/** This week's completed / planned trainings per dog that has any (US-007). */
function dogProgress(completed: TrainingRecord[], open: TrainingRecord[]) {
  const byDog = new Map<
    string,
    { dog: TrainingRecord["dog"]; completed: number; planned: number }
  >();
  for (const record of [...completed, ...open]) {
    const entry = byDog.get(record.dog.id) ?? {
      dog: record.dog,
      completed: 0,
      planned: 0,
    };
    entry.planned++;
    if (record.completedAt) entry.completed++;
    byDog.set(record.dog.id, entry);
  }
  return [...byDog.values()].sort((a, b) =>
    a.dog.name.localeCompare(b.dog.name, "cs"),
  );
}
