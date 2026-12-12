import { toast } from "@heroui/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { dogProfileKey } from "@/entities/dog/api/dogProfileQueryOptions";
import { eventsKey } from "@/entities/event/api/eventsQueryOptions";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  scheduleExercises,
  scheduleLesson,
} from "@/features/events/api/scheduleEvents";
import type { ScheduleValues } from "@/features/events/schemas/scheduleSchema";

export function useScheduleExercises(onSaved: () => void) {
  const { t } = useTranslation();
  const { user } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      dogId,
      values,
    }: {
      dogId: string;
      values: ScheduleValues;
    }) => scheduleExercises(dogId, values),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: eventsKey(user?.id) }),
        client.invalidateQueries({ queryKey: dogProfileKey(user?.id) }),
      ]);
      toast.success(t(($) => $.planning.success));
      onSaved();
    },
  });
}

export function useScheduleLesson(onSaved: () => void) {
  const { t } = useTranslation();
  const { user } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      dogId,
      row,
    }: {
      dogId: string;
      row: ScheduleValues["exercises"][number];
    }) => scheduleLesson(dogId, row),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: eventsKey(user?.id) });
      toast.success(t(($) => $.planning.lessonSuccess));
      onSaved();
    },
  });
}
