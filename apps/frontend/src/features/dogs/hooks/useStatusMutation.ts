import { toast } from "@heroui/react";
import {
  type QueryKey,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { dogExerciseQueryOptions } from "@/entities/dog/api/dogExerciseQueryOptions";
import { dogSelectionQueryOptions } from "@/entities/dog/api/dogProfileQueryOptions";
import type {
  ExerciseStatus,
  GoalStatus,
} from "@/entities/dog/schemas/statusSchema";
import { subscriptionError } from "@/entities/subscription/hooks/subscriptionError";
import { usePlusOffer } from "@/entities/subscription/hooks/useSubscription";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  updateExerciseStatus,
  updateGoalStatus,
} from "@/features/dogs/api/dogDisciplineMutations";

import { invalidateDogQueries } from "./useDogProfileMutation";

type Target = { disciplineId: string; goalId: string; name: string };
type StatusChange =
  | (Target & { kind: "goal"; status: GoalStatus })
  | (Target & { kind: "exercise"; exerciseId: string; status: ExerciseStatus });

/**
 * Changes a goal or exercise status for one dog. The new status shows at once;
 * a failed save restores the previous one and offers a retry. The success
 * toast waits for the server.
 */
function useStatusMutation<Change extends StatusChange>(
  dogId: string,
  mutationFn: (change: Change) => Promise<void>,
) {
  const { t } = useTranslation();
  const { user } = useSession();
  const client = useQueryClient();
  const offer = usePlusOffer();

  const mutation = useMutation({
    // Offline, the default ("online") would pause the request and leave the
    // optimistic status looking saved; fail at once instead, roll back and
    // offer the retry.
    networkMode: "always",
    mutationFn,
    onMutate: async (change) => {
      const selection = dogSelectionQueryOptions(
        user?.id,
        dogId,
        change.disciplineId,
      ).queryKey;
      const detail =
        change.kind === "exercise"
          ? dogExerciseQueryOptions(user?.id, dogId, change.exerciseId).queryKey
          : undefined;
      const keys: QueryKey[] = detail ? [selection, detail] : [selection];
      await Promise.all(
        keys.map((queryKey) => client.cancelQueries({ queryKey, exact: true })),
      );
      const previous = keys.map(
        (queryKey) => [queryKey, client.getQueryData(queryKey)] as const,
      );
      client.setQueryData(selection, (data) =>
        data
          ? {
              goals: data.goals.map((goal) =>
                goal.goalId !== change.goalId
                  ? goal
                  : change.kind === "goal"
                    ? { ...goal, status: change.status }
                    : {
                        ...goal,
                        exercises: goal.exercises.map((exercise) =>
                          exercise.exerciseId === change.exerciseId
                            ? { ...exercise, status: change.status }
                            : exercise,
                        ),
                      },
              ),
            }
          : data,
      );
      if (detail && change.kind === "exercise") {
        client.setQueryData(
          detail,
          (data) =>
            data && {
              ...data,
              exercise: { ...data.exercise, status: change.status },
            },
        );
      }
      return { previous };
    },
    onError: (_error, change, context) => {
      for (const [queryKey, data] of context?.previous ?? []) {
        client.setQueryData(queryKey, data);
      }
      if (subscriptionError(_error) === "goalLimit") {
        offer({ reason: "goals", onSuccess: () => mutation.mutate(change) });
        return;
      }
      // Stays until dismissed so the handler has time to retry.
      const id = toast.danger(
        t(($) => $.status.saveError),
        {
          timeout: 0,
          actionProps: {
            children: t(($) => $.status.retry),
            variant: "danger",
            onPress: () => {
              toast.close(id);
              mutation.mutate(change);
            },
          },
        },
      );
    },
    onSuccess: (_result, change) => {
      const name = { name: change.name };
      // A goal moves to another section, so every goal change is confirmed;
      // an exercise detail shows its new status in place (only pausing has a
      // consequence worth a toast: it is no longer offered when scheduling).
      if (change.kind === "exercise") {
        if (change.status === "paused") {
          toast.success(
            t(($) => $.status.exercisePaused),
            {
              description: t(($) => $.status.exercisePausedDescription, name),
            },
          );
        }
      } else if (change.status === "paused") {
        toast.success(
          t(($) => $.status.goalPaused),
          {
            description: t(($) => $.status.goalPausedDescription, name),
          },
        );
      } else if (change.status === "completed") {
        toast.success(
          t(($) => $.status.goalCompleted),
          {
            description: t(($) => $.status.goalCompletedDescription, name),
          },
        );
      } else {
        toast.success(
          t(($) => $.status.goalResumed),
          {
            description: t(($) => $.status.goalResumedDescription, name),
          },
        );
      }
    },
    // A goal's status changes the Free goal count and the library's completed
    // goals; either status pauses or resumes the dog's sessions.
    onSettled: (_result, _error, change) =>
      invalidateDogQueries(
        client,
        user?.id,
        change.kind === "goal"
          ? [
              "dog",
              "planning",
              "library",
              "events",
              "subscription",
              "dogChoices",
            ]
          : ["dog", "planning", "events"],
        dogId,
      ),
  });
  return mutation;
}

export function useUpdateGoalStatus(dogId: string) {
  return useStatusMutation(
    dogId,
    (change: Extract<StatusChange, { kind: "goal" }>) =>
      updateGoalStatus(
        dogId,
        change.disciplineId,
        change.goalId,
        change.status,
      ),
  );
}

export function useUpdateExerciseStatus(dogId: string) {
  return useStatusMutation(
    dogId,
    (change: Extract<StatusChange, { kind: "exercise" }>) =>
      updateExerciseStatus(
        dogId,
        change.disciplineId,
        change.goalId,
        change.exerciseId,
        change.status,
      ),
  );
}
