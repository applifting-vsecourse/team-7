import { useNavigate } from "@tanstack/react-router";

import type { DogExerciseDetail } from "@/features/dogs/api/dogExerciseQueryOptions";
import type { ExerciseStatus } from "@/features/dogs/schemas/statusSchema";

import { useRemoveExercise } from "./useRemoveExercise";
import { useUpdateExerciseStatus } from "./useStatusMutation";

export function useDogExerciseActions({ dog, exercise }: DogExerciseDetail) {
  const navigate = useNavigate();
  const { goal } = exercise;
  const setStatus = useUpdateExerciseStatus(dog.id);
  const remove = useRemoveExercise(dog.id, goal.discipline.id, () =>
    navigate({
      to: "/dogs/$dogId/disciplines/$disciplineId",
      params: { dogId: dog.id, disciplineId: goal.discipline.id },
    }),
  );
  const onAction = (key: string) => {
    if (key === "remove") {
      remove.mutate({ goalId: goal.id, exerciseId: exercise.id });
      return;
    }
    setStatus.mutate({
      kind: "exercise",
      disciplineId: goal.discipline.id,
      goalId: goal.id,
      exerciseId: exercise.id,
      name: exercise.name,
      status: key as ExerciseStatus,
    });
  };
  return {
    onAction,
    pending: remove.isPending || setStatus.isPending,
    removeError: remove.isError,
  };
}
