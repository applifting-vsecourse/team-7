import {
  type InvalidateQueryFilters,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import {
  type DisciplineDetail,
  disciplinesKey,
  type Goal,
} from "@/entities/discipline/api/disciplinesQueryOptions";
import {
  copyCatalogDiscipline,
  createDiscipline,
  createExercise,
  createGoal,
  deleteDiscipline,
  deleteExercise,
  deleteGoal,
  reorderExercises,
  updateDiscipline,
  updateExercise,
  updateGoal,
} from "@/entities/discipline/api/libraryMutations";
import { sortByIds } from "@/entities/discipline/lib/exerciseOrder";
import type { LibraryItemValues } from "@/entities/discipline/schemas/libraryItemSchema";
import { dogProfileKey } from "@/entities/dog/api/dogProfileQueryOptions";
import {
  eventsKey,
  planningExercisesKey,
} from "@/entities/event/api/eventsQueryOptions";
import {
  saveDisciplineSelection,
  type GoalSelection,
} from "@/lib/api/dogSelection";

import { useSession } from "@/features/auth/hooks/useSession";

/** Applies a confirmed change to a cached discipline detail. */
type Patch<TVariables, TResult> = (
  detail: DisciplineDetail,
  variables: TVariables,
  result: TResult,
) => DisciplineDetail;

type Options<TVariables, TResult> = {
  patch?: Patch<TVariables, TResult>;
  /**
   * Whether the change shows up in scheduled trainings (calendar, overview):
   * they display library names and procedures, and lose trainings when a
   * library item or a dog's selection is removed. Creating doesn't touch them.
   */
  refreshesEvents?: (variables: TVariables) => boolean;
  /** Other queries that show the change, refetched in the background. */
  alsoRefreshes?: (userId: string | undefined) => InvalidateQueryFilters[];
  /** Refetches the library after a failure, e.g. a rejected stale list. */
  refetchOnError?: boolean;
};

/**
 * `patch` is for edits of a list on the current page: the cache changes as
 * soon as the server confirms, so the dialog closes on the new list, its
 * enter / exit animation (PresenceList, where the list has one) plays in view
 * rather than under the backdrop, and a removed row can't be acted on again. The refetch isn't
 * awaited; flows that navigate afterwards keep waiting for fresh data.
 */
function useLibraryMutation<TVariables, TResult = unknown>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
  {
    patch,
    refreshesEvents,
    alsoRefreshes,
    refetchOnError,
  }: Options<TVariables, TResult> = {},
) {
  const { user } = useSession();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: async (result, variables) => {
      if (patch) {
        const details = { queryKey: [...disciplinesKey(user?.id), "detail"] };
        await queryClient.cancelQueries(details);
        queryClient.setQueriesData<DisciplineDetail>(
          details,
          (detail) => detail && patch(detail, variables, result),
        );
      }
      if (refreshesEvents?.(variables)) {
        void queryClient.invalidateQueries({ queryKey: eventsKey(user?.id) });
      }
      for (const filters of alsoRefreshes?.(user?.id) ?? []) {
        void queryClient.invalidateQueries(filters);
      }
      const refetch = queryClient.invalidateQueries({
        queryKey: disciplinesKey(user?.id),
      });
      if (!patch) await refetch;
    },
    onError: refetchOnError
      ? () =>
          void queryClient.invalidateQueries({
            queryKey: disciplinesKey(user?.id),
          })
      : undefined,
  });
}

const mapExercises = (
  detail: DisciplineDetail,
  update: (exercises: Goal["exercises"], goal: Goal) => Goal["exercises"],
) => ({
  ...detail,
  goals: detail.goals.map((goal) => ({
    ...goal,
    exercises: update(goal.exercises, goal),
  })),
});

const always = () => true;
export function useCreateDiscipline() {
  return useLibraryMutation(createDiscipline);
}

export function useUpdateDiscipline() {
  return useLibraryMutation(updateDiscipline, { refreshesEvents: always });
}

/** Copies a catalog discipline into the library and returns the existing copy if present. */
export function useCopyCatalogDiscipline() {
  return useLibraryMutation(copyCatalogDiscipline);
}

export function useDeleteDiscipline() {
  return useLibraryMutation(deleteDiscipline, { refreshesEvents: always });
}

export function useCreateGoal() {
  return useLibraryMutation(createGoal, {
    patch: (detail, { disciplineId, values }, saved) =>
      detail.id === disciplineId
        ? {
            ...detail,
            goals: [
              ...detail.goals,
              {
                id: saved.id,
                name: values.name,
                criterion: values.text || null,
                exercises: [],
                dogs: [],
                dogCount: 0,
              },
            ],
          }
        : detail,
  });
}

export function useUpdateGoal() {
  return useLibraryMutation(updateGoal, {
    refreshesEvents: always,
    patch: (detail, { id, values }) => ({
      ...detail,
      goals: detail.goals.map((goal) =>
        goal.id === id
          ? { ...goal, name: values.name, criterion: values.text || null }
          : goal,
      ),
    }),
  });
}

export function useDeleteGoal() {
  return useLibraryMutation(deleteGoal, {
    refreshesEvents: always,
    patch: (detail, id) => ({
      ...detail,
      goals: detail.goals.filter((goal) => goal.id !== id),
    }),
  });
}

const exerciseFields = (values: LibraryItemValues) => ({
  name: values.name,
  procedure: values.text || null,
  steps: values.steps,
});
const refreshDogProfiles = (userId?: string) => [
  { queryKey: dogProfileKey(userId) },
];

export function useCreateExercise() {
  return useLibraryMutation(createExercise, {
    alsoRefreshes: refreshDogProfiles,
    patch: (detail, { goalId, values }, saved) =>
      mapExercises(detail, (exercises, goal) =>
        goal.id === goalId
          ? [
              ...exercises,
              { ...exerciseFields(values), id: saved.id, dogCount: 0 },
            ]
          : exercises,
      ),
  });
}

export function useUpdateExercise() {
  return useLibraryMutation(updateExercise, {
    refreshesEvents: always,
    alsoRefreshes: refreshDogProfiles,
    patch: (detail, { id, values }) =>
      mapExercises(detail, (exercises) =>
        exercises.map((exercise) =>
          exercise.id === id
            ? { ...exercise, ...exerciseFields(values) }
            : exercise,
        ),
      ),
  });
}

export type AssignedGoal = GoalSelection;

/**
 * Gives a dog the picked goals and exercises of a discipline. The selection is
 * replaced, so it's only for dogs that don't train the discipline yet.
 */
export function useAssignDiscipline() {
  return useLibraryMutation(saveDisciplineSelection);
}

/** Takes all goals and exercises of a discipline from a dog. */
export function useClearDisciplineSelection() {
  return useLibraryMutation(
    (target: { dogId: string; disciplineId: string }) =>
      saveDisciplineSelection({ ...target, goals: [] }),
    {
      // Clearing the selection cancels the dog's planned trainings.
      refreshesEvents: always,
      patch: (detail, { disciplineId, dogId }) =>
        detail.id === disciplineId
          ? { ...detail, dogs: detail.dogs.filter((dog) => dog.id !== dogId) }
          : detail,
    },
  );
}

export function useDeleteExercise() {
  return useLibraryMutation(deleteExercise, {
    refreshesEvents: always,
    patch: (detail, id) =>
      mapExercises(detail, (exercises) =>
        exercises.filter((exercise) => exercise.id !== id),
      ),
  });
}

/**
 * Saves the handler's order of a goal's exercises (#73). The list shows
 * `variables` while the request runs, so a failure falls back to the cached
 * order on its own. Dogs' plans and the planning dialog list exercises in
 * this order too.
 */
export function useReorderExercises() {
  return useLibraryMutation(reorderExercises, {
    patch: (detail, { goalId, exerciseIds }) =>
      mapExercises(detail, (exercises, goal) =>
        goal.id === goalId ? sortByIds(exercises, exerciseIds) : exercises,
      ),
    alsoRefreshes: (userId) => [
      {
        queryKey: dogProfileKey(userId),
        predicate: ({ queryKey }) => queryKey.includes("selection"),
      },
      { queryKey: planningExercisesKey(userId) },
    ],
    // A 409 means the goal's exercises changed elsewhere; show the new list.
    refetchOnError: true,
  });
}
