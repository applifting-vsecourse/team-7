import { type LocalCalendar, shiftDay } from "@/shared/domain/local-calendar";

export type ReturnRecord = {
  dog: { id: string; name: string };
  exercise: { id: string; name: string } | null;
  completedAt: Date | null;
  successfulAttempts: number | null;
  totalAttempts: number | null;
};

/** Two empty weeks break the streak (US-007); that is a pause worth a welcome. */
export const PAUSE_DAYS = 14;
/** After this long, start with what the dog does best rather than the last thing. */
export const LONG_PAUSE_DAYS = 42;

const rate = (records: ReturnRecord[]) =>
  records.reduce((sum, record) => sum + (record.successfulAttempts ?? 0), 0) /
  records.reduce((sum, record) => sum + record.totalAttempts!, 0);

/**
 * US-013: a welcome after a pause, with one exercise to start with, or null.
 * It never says how long the pause was; it disappears with the first new
 * training. `records` are completions, oldest first.
 */
export function welcomeBack(
  records: ReturnRecord[],
  { today, dayOf }: LocalCalendar,
) {
  const trainings = records.filter((record) => record.exercise !== null);
  const last = trainings.at(-1);
  const lastDay = records.length ? dayOf(records.at(-1)!.completedAt!) : null;
  if (!last || !lastDay || lastDay > shiftDay(today, -PAUSE_DAYS)) return null;
  const long = lastDay <= shiftDay(today, -LONG_PAUSE_DAYS);
  // After a long pause: the exercise with the best success in the last
  // measured sessions before it, for a quick win. Otherwise the last one.
  let pick = last;
  if (long) {
    const groups = new Map<string, ReturnRecord[]>();
    for (const record of trainings.filter((item) => item.totalAttempts)) {
      const key = `${record.dog.id}:${record.exercise!.id}`;
      groups.set(key, [...(groups.get(key) ?? []), record]);
    }
    let best = -1;
    for (const group of groups.values()) {
      const value = rate(group.slice(-3));
      if (value > best) [best, pick] = [value, group.at(-1)!];
    }
  }
  const latest = trainings.findLast(
    (record) =>
      record.dog.id === pick.dog.id &&
      record.exercise!.id === pick.exercise!.id,
  )!;
  return {
    dog: pick.dog,
    exercise: pick.exercise!,
    easier: long && pick !== last,
    lastResult: latest.totalAttempts
      ? {
          successful: latest.successfulAttempts ?? 0,
          total: latest.totalAttempts,
        }
      : null,
  };
}
