import type { Goal } from "@/features/disciplines/api/disciplinesQueryOptions";
// Picked exercise IDs per goal; a goal without a key isn't picked. A picked
// goal always has at least one exercise: a dog can't train a goal without any.
export type Selection = Record<string, string[]>;

export const isAssignable = (goal: Goal) => goal.exercises.length > 0;

export const selectAll = (goals: Goal[]): Selection =>
  Object.fromEntries(
    goals
      .filter(isAssignable)
      .map((goal) => [goal.id, goal.exercises.map((exercise) => exercise.id)]),
  );

export function exerciseSelection(
  goal: Goal,
  previous: string[],
  exerciseId: string,
  isSelected: boolean,
) {
  // Keep the library order so the request reads like the screen.
  return goal.exercises
    .map((exercise) => exercise.id)
    .filter((id) => (id === exerciseId ? isSelected : previous.includes(id)));
}
