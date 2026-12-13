import { toast } from "@heroui/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  removeExercise,
  type ExerciseAssignment,
} from "@/features/dogs/api/dogDisciplineMutations";

import { useAssignExercise } from "./useDogDisciplineMutations";
import { DOG_PLAN, invalidateDogQueries } from "./useDogProfileMutation";

export function useRemoveExercise(
  dogId: string,
  disciplineId: string,
  onRemoved: () => void | Promise<void>,
) {
  const { t } = useTranslation();
  const { user } = useSession();
  const client = useQueryClient();
  const assign = useAssignExercise(dogId, disciplineId);

  return useMutation({
    mutationFn: (assignment: ExerciseAssignment) =>
      removeExercise(dogId, disciplineId, assignment),
    onSuccess: async (_result, assignment) => {
      let undoPending = false;
      const undo = async () => {
        if (undoPending) return;
        undoPending = true;
        try {
          await assign.mutateAsync(assignment);
          toast.close(toastId);
          toast.success(t(($) => $.exerciseDetail.restored));
        } catch {
          toast.danger(t(($) => $.training.undoError));
        } finally {
          undoPending = false;
        }
      };
      const toastId = toast.success(
        t(($) => $.exerciseDetail.removed),
        {
          timeout: 10000,
          actionProps: {
            children: t(($) => $.training.undo),
            variant: "ghost",
            onPress: () => void undo(),
          },
        },
      );
      // The exercise's future sessions are dropped; the goal count stays.
      await invalidateDogQueries(
        client,
        user?.id,
        [...DOG_PLAN, "events"],
        dogId,
      );
      await onRemoved();
    },
  });
}
