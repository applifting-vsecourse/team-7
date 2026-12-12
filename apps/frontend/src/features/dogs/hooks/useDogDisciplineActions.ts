import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";

import type { Goal } from "@/features/disciplines/api/disciplinesQueryOptions";
import type { LibraryItemValues } from "@/features/disciplines/schemas/libraryItemSchema";
import type { GoalStatus } from "@/features/dogs/schemas/statusSchema";
import {
  usePlusOffer,
  useSubscription,
} from "@/features/subscription/hooks/useSubscription";

import {
  useAssignExercise,
  useAssignGoal,
  useCreateDogExercise,
  useCreateDogGoal,
  useRemoveDiscipline,
  useRemoveGoal,
} from "./useDogDisciplineMutations";
import { useUpdateGoalStatus } from "./useStatusMutation";

export type CreateDogDisciplineItem =
  | { type: "goal" }
  | { type: "exercise"; goalId: string };

export function useDogDisciplineActions(dogId: string, disciplineId: string) {
  const navigate = useNavigate();
  const subscription = useSubscription();
  const offer = usePlusOffer();
  const limited =
    !!subscription.data &&
    subscription.data.goalLimit !== null &&
    subscription.data.goals >= subscription.data.goalLimit;
  const [creating, setCreating] = useState<CreateDogDisciplineItem | null>(
    null,
  );
  const [removing, setRemoving] = useState<
    { type: "discipline" } | { type: "goal"; goalId: string } | null
  >(null);
  const setStatus = useUpdateGoalStatus(dogId);
  const assignGoal = useAssignGoal(dogId, disciplineId);
  const assignExercise = useAssignExercise(dogId, disciplineId);
  const removeDiscipline = useRemoveDiscipline(dogId, disciplineId);
  const removeGoal = useRemoveGoal(dogId, disciplineId);
  const createGoal = useCreateDogGoal(dogId, disciplineId);
  const createExercise = useCreateDogExercise(dogId, disciplineId);
  const removal =
    removing?.type === "discipline" ? removeDiscipline : removeGoal;
  const assignmentPending =
    assignGoal.isPending ||
    assignExercise.isPending ||
    removeGoal.isPending ||
    removeDiscipline.isPending;
  const resetAssignments = () => {
    assignGoal.reset();
    assignExercise.reset();
    removeGoal.reset();
    removeDiscipline.reset();
  };
  const withGoalCapacity = (action: () => void) => {
    if (limited) offer({ reason: "goals", onSuccess: action });
    else action();
  };
  const submitCreate = async (values: LibraryItemValues) => {
    if (!creating) return;
    if (creating.type === "exercise") {
      await createExercise.mutateAsync({ goalId: creating.goalId, values });
    } else {
      await createGoal.mutateAsync(values);
    }
    setCreating(null);
  };
  const confirmRemoval = async () => {
    if (!removing) return;
    try {
      if (removing.type === "goal") {
        await removeGoal.mutateAsync({ goalId: removing.goalId });
        setRemoving(null);
      } else {
        await removeDiscipline.mutateAsync();
        setRemoving(null);
        await navigate({ to: "/dogs/$dogId", params: { dogId } });
      }
    } catch {
      // The removal dialog keeps the error available for retry.
    }
  };
  return {
    creating,
    removing,
    assignmentPending: assignmentPending || setStatus.isPending,
    assignmentError: [
      assignGoal,
      assignExercise,
      removeGoal,
      removeDiscipline,
    ].some((action) => action.isError),
    createPending: createGoal.isPending || createExercise.isPending,
    removePending: removal.isPending,
    removeError: removal.isError,
    cancelCreation: () => setCreating(null),
    cancelRemoval: () => setRemoving(null),
    submitCreate,
    confirmRemoval,
    showCreateGoal: () => withGoalCapacity(() => setCreating({ type: "goal" })),
    showCreateExercise: (goalId: string) =>
      setCreating({ type: "exercise", goalId }),
    showRemoveDiscipline: () => {
      resetAssignments();
      setRemoving({ type: "discipline" });
    },
    showRemoveGoal: (goalId: string) => {
      resetAssignments();
      setRemoving({ type: "goal", goalId });
    },
    assignGoal: (goalId: string) =>
      withGoalCapacity(() => {
        resetAssignments();
        assignGoal.mutate({ goalId });
      }),
    assignExercise: (goalId: string, exerciseId: string) => {
      resetAssignments();
      assignExercise.mutate({ goalId, exerciseId });
    },
    updateGoalStatus: (goal: Goal, status: GoalStatus) =>
      setStatus.mutate({
        kind: "goal",
        disciplineId,
        goalId: goal.id,
        name: goal.name,
        status,
      }),
  };
}
