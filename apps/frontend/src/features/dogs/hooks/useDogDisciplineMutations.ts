import { useQueryClient } from "@tanstack/react-query";

import { disciplineQueryOptions } from "@/entities/discipline/api/disciplinesQueryOptions";
import type { LibraryItemValues } from "@/entities/discipline/schemas/libraryItemSchema";
import {
  saveDisciplineSelection,
  type GoalSelection,
} from "@/lib/api/dogSelection";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  assignExercise,
  assignGoal,
  createDogDiscipline,
  createDogExercise,
  createDogGoal,
  removeDiscipline,
  removeGoal,
  type ExerciseAssignment,
} from "@/features/dogs/api/dogDisciplineMutations";

import { DOG_PLAN, useDogProfileMutation } from "./useDogProfileMutation";

export function useCreateDogDiscipline(dogId: string) {
  return useDogProfileMutation(
    (values: LibraryItemValues) => createDogDiscipline(dogId, values),
    DOG_PLAN,
  );
}

export function useSaveDisciplineSelection(dogId: string) {
  return useDogProfileMutation(
    ({
      disciplineId,
      goals,
    }: {
      disciplineId: string;
      goals: GoalSelection[];
    }) => saveDisciplineSelection({ dogId, disciplineId, goals }),
    DOG_PLAN,
  );
}

export function useRemoveDiscipline(dogId: string, disciplineId: string) {
  return useDogProfileMutation(
    () => removeDiscipline(dogId, disciplineId),
    DOG_PLAN,
  );
}

export function useAssignGoal(dogId: string, disciplineId: string) {
  const { user } = useSession();
  const client = useQueryClient();

  return useDogProfileMutation(({ goalId }: { goalId: string }) => {
    const discipline = client.getQueryData(
      disciplineQueryOptions(user?.id, disciplineId).queryKey,
    );
    const goal = discipline?.goals.find((item) => item.id === goalId);
    return assignGoal(dogId, disciplineId, {
      goalId,
      exerciseIds: goal?.exercises.map((item) => item.id) ?? [],
    });
  }, DOG_PLAN);
}

export function useRemoveGoal(dogId: string, disciplineId: string) {
  return useDogProfileMutation(
    (input: { goalId: string }) => removeGoal(dogId, disciplineId, input),
    DOG_PLAN,
  );
}

export function useAssignExercise(dogId: string, disciplineId: string) {
  return useDogProfileMutation(
    (input: ExerciseAssignment) => assignExercise(dogId, disciplineId, input),
    DOG_PLAN,
  );
}

export function useCreateDogGoal(dogId: string, disciplineId: string) {
  return useDogProfileMutation(
    (values: LibraryItemValues) => createDogGoal(dogId, disciplineId, values),
    DOG_PLAN,
  );
}

export function useCreateDogExercise(dogId: string, disciplineId: string) {
  return useDogProfileMutation(
    ({ goalId, values }: { goalId: string; values: LibraryItemValues }) =>
      createDogExercise(dogId, disciplineId, goalId, values),
    DOG_PLAN,
  );
}
