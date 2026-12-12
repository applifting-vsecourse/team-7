import { toast } from "@heroui/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { disciplinesKey } from "@/entities/discipline/api/disciplinesQueryOptions";
import { dogProfileKey } from "@/entities/dog/api/dogProfileQueryOptions";
import {
  eventsKey,
  planningExercisesKey,
} from "@/entities/event/api/eventsQueryOptions";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  removeExercise,
  type ExerciseAssignment,
} from "@/features/dogs/api/dogDisciplineMutations";

import { useAssignExercise } from "./useDogDisciplineMutations";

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
      await Promise.all([
        client.invalidateQueries({ queryKey: dogProfileKey(user?.id) }),
        client.invalidateQueries({ queryKey: eventsKey(user?.id) }),
        client.invalidateQueries({ queryKey: disciplinesKey(user?.id) }),
        client.invalidateQueries({
          queryKey: planningExercisesKey(user?.id, dogId),
        }),
      ]);
      await onRemoved();
    },
  });
}
