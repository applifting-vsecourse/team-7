import { toast } from "@heroui/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { api } from "@/lib/api-client";

import { useSession } from "@/features/auth/hooks/useSession";

import { dogDisciplinePath } from "../api/dogProfileQueryOptions";
import { invalidateDog } from "./useDogProfileMutation";

export type GoalExam = { date: string | null; name: string | null };

/** US-015: sets or clears the exam or competition date of a dog's goal. */
export function useGoalExam(
  dogId: string,
  disciplineId: string,
  goalId: string,
  onSaved: () => void,
) {
  const { t } = useTranslation();
  const { user } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (exam: GoalExam) =>
      api.put(
        `${dogDisciplinePath(dogId, disciplineId)}/goals/${encodeURIComponent(goalId)}/exam`,
        { json: exam },
      ),
    onSuccess: async (_, exam) => {
      toast.success(
        exam.date ? t(($) => $.exam.saved) : t(($) => $.exam.removed),
      );
      onSaved();
      await invalidateDog(client, user?.id);
    },
    onError: () => toast.danger(t(($) => $.disciplines.saveError)),
  });
}
