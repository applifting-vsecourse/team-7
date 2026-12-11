import { useState } from "react";

import type { Goal } from "@/features/disciplines/api/disciplinesQueryOptions";
import type { AssignedGoal } from "@/features/disciplines/hooks/useLibraryMutations";
import {
  exerciseSelection,
  isAssignable,
  selectAll,
  type Selection,
} from "@/features/disciplines/lib/assignDogSelection";

export function useAssignDogGoals(
  goals: Goal[],
  onSubmit: (goals: AssignedGoal[]) => void,
) {
  const [selection, setSelection] = useState<Selection>(() => selectAll(goals));
  const [showRequired, setShowRequired] = useState(false);
  const picked = Object.entries(selection).map(([goalId, exerciseIds]) => ({
    goalId,
    exerciseIds,
  }));
  const exerciseCount = picked.reduce(
    (sum, goal) => sum + goal.exerciseIds.length,
    0,
  );
  const isAllSelected = goals
    .filter(isAssignable)
    .every((goal) => selection[goal.id]?.length === goal.exercises.length);
  const update = (next: Selection) => {
    setSelection(next);
    setShowRequired(false);
  };
  const toggleGoal = (goal: Goal, isSelected: boolean) => {
    const next = { ...selection };
    if (isSelected) {
      next[goal.id] = goal.exercises.map((exercise) => exercise.id);
    } else {
      delete next[goal.id];
    }
    update(next);
  };
  const toggleExercise = (
    goal: Goal,
    exerciseId: string,
    isSelected: boolean,
  ) => {
    const next = exerciseSelection(
      goal,
      selection[goal.id] ?? [],
      exerciseId,
      isSelected,
    );
    if (next.length === 0) {
      toggleGoal(goal, false);
    } else {
      update({ ...selection, [goal.id]: next });
    }
  };
  return {
    selection,
    showRequired,
    picked,
    exerciseCount,
    isAllSelected,
    toggleGoal,
    toggleExercise,
    toggleAll: () => update(isAllSelected ? {} : selectAll(goals)),
    submit: () => {
      if (picked.length === 0) setShowRequired(true);
      else onSubmit(picked);
    },
  };
}
