/** US-009: trainings 1, 5, 10 and 25 are milestones, then every 50th. */
const EARLY_TRAINING_MILESTONES = [1, 5, 10, 25];

export const isTrainingMilestone = (count: number) =>
  EARLY_TRAINING_MILESTONES.includes(count) || (count > 0 && count % 50 === 0);

/** The first training milestone above `count`. */
export const nextTrainingMilestone = (count: number) =>
  EARLY_TRAINING_MILESTONES.find((milestone) => milestone > count) ??
  (Math.floor(count / 50) + 1) * 50;

/** Adds calendar months; a missing day (31 Jan + 1) falls on the month's last day. */
export function addMonths(date: Date, months: number) {
  const target = new Date(date);
  target.setUTCDate(1);
  target.setUTCMonth(target.getUTCMonth() + months);
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return target;
}

/** Anniversaries in months: 1, 2, 3, 6, then every year. */
const anniversaryMonths = (index: number) =>
  index < 4 ? [1, 2, 3, 6][index]! : (index - 3) * 12;

export type Milestone =
  | { kind: "trainings"; count: number; reachedAt: Date }
  | { kind: "goal"; goal: { id: string; name: string }; reachedAt: Date }
  | { kind: "anniversary"; months: number; reachedAt: Date };

/**
 * A dog's milestones, newest first, computed from history so undo or deletion
 * never leaves a stale one. `completions` are completion dates, oldest first.
 */
export function milestones(
  completions: Date[],
  goals: { id: string; name: string; completedAt: Date }[],
  now: Date,
) {
  const items: Milestone[] = completions.flatMap((reachedAt, index) =>
    isTrainingMilestone(index + 1)
      ? [{ kind: "trainings" as const, count: index + 1, reachedAt }]
      : [],
  );
  for (const { completedAt, ...goal } of goals) {
    items.push({ kind: "goal", goal, reachedAt: completedAt });
  }
  const first = completions[0];
  for (let index = 0; first; index++) {
    const months = anniversaryMonths(index);
    const reachedAt = addMonths(first, months);
    if (reachedAt > now) break;
    items.push({ kind: "anniversary", months, reachedAt });
  }
  const count = completions.length;
  const next = nextTrainingMilestone(count);
  return {
    items: items.sort((a, b) => b.reachedAt.getTime() - a.reachedAt.getTime()),
    next: { count: next, remaining: next - count },
  };
}
