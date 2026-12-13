import { toast } from "@heroui/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { HTTPError } from "ky";
import { useTranslation } from "react-i18next";

import { dogProfileKey } from "@/entities/dog/api/dogProfileQueryOptions";
import { eventsKey } from "@/entities/event/api/eventsQueryOptions";

import { useSession } from "@/features/auth/hooks/useSession";
import { moveEvent } from "@/features/events/api/eventMutations";

const hasScheduleErrorCode = (error: unknown, code: string) =>
  error instanceof HTTPError &&
  (error as HTTPError & { subscriptionCode?: string }).subscriptionCode ===
    code;

export const isDuplicateTimeError = (error: unknown) =>
  hasScheduleErrorCode(error, "duplicateTime");

export const isCompletedMoveError = (error: unknown) =>
  hasScheduleErrorCode(error, "completed");

/** Reschedules a training without a dialog, e.g. after a calendar drop. */
export function useMoveEvent() {
  const { user } = useSession();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: moveEvent,
    onSuccess: async () => {
      toast.success(t(($) => $.training.moved));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: eventsKey(user?.id) }),
        queryClient.invalidateQueries({ queryKey: dogProfileKey(user?.id) }),
      ]);
    },
    onError: (error) => {
      toast.danger(
        isDuplicateTimeError(error)
          ? t(($) => $.training.duplicateTime)
          : isCompletedMoveError(error)
            ? t(($) => $.training.completedMove)
            : t(($) => $.training.error),
      );
    },
  });
}
