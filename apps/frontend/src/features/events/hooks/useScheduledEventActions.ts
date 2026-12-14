import { toast } from "@heroui/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { dogProfileKey } from "@/entities/dog/api/dogProfileQueryOptions";
import { eventsKey } from "@/entities/event/api/eventsQueryOptions";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  deleteEvent,
  reopenEvent,
  rescheduleEvent,
  saveEventResult,
  undoEvent,
  type EventScope,
} from "@/features/events/api/eventMutations";
import { isDuplicateTimeError } from "@/features/events/hooks/useMoveEvent";

function useRefreshEvents() {
  const { user } = useSession();
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: eventsKey(user?.id) }),
      queryClient.invalidateQueries({ queryKey: dogProfileKey(user?.id) }),
    ]);
}

function useUndoEvent(id: string) {
  const refresh = useRefreshEvents();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: (token: string) => undoEvent(id, token),
    onSuccess: async () => {
      await refresh();
      toast.success(t(($) => $.training.restored));
    },
  });
}

function useEventUndoToast(id: string) {
  const { t } = useTranslation();
  const undo = useUndoEvent(id);
  return (message: string, token: string) => {
    const toastId = toast.success(message, {
      timeout: 10000,
      actionProps: {
        children: t(($) => $.training.undo),
        variant: "ghost",
        onPress: () => {
          // Updating immediately prevents duplicate requests while undo is pending.
          toast.update(toastId, message, {
            timeout: 0,
            actionProps: {
              children: t(($) => $.training.undo),
              isPending: true,
              isDisabled: true,
            },
          });
          void undo
            .mutateAsync(token)
            .then(() => {
              toast.close(toastId);
            })
            .catch((error: unknown) => {
              toast.close(toastId);
              toast.danger(
                isDuplicateTimeError(error)
                  ? t(($) => $.training.duplicateTime)
                  : t(($) => $.training.undoError),
              );
            });
        },
      },
    });
  };
}

type EventFeedback = {
  onSaved: () => Promise<void>;
  showUndo: (message: string, token: string) => void;
};

function useEventMutation<Result, Variables>(
  mutationFn: (variables: Variables) => Promise<Result>,
  feedback: (result: Result) => void,
  onSaved: EventFeedback["onSaved"],
) {
  return useMutation({
    mutationFn,
    onSuccess: async (result) => {
      feedback(result);
      await onSaved();
    },
  });
}

function useSaveEventResult(id: string, { onSaved, showUndo }: EventFeedback) {
  const { t } = useTranslation();
  return useEventMutation(
    (values: Parameters<typeof saveEventResult>[1]) =>
      saveEventResult(id, values),
    (result) => {
      if (result) {
        showUndo(
          t(($) => $.training.reopened),
          result.token,
        );
      } else {
        toast.success(t(($) => $.training.saved));
      }
    },
    onSaved,
  );
}

function useRescheduleEvent(id: string, { onSaved, showUndo }: EventFeedback) {
  const { t } = useTranslation();
  return useEventMutation(
    (values: Parameters<typeof rescheduleEvent>[1]) =>
      rescheduleEvent(id, values),
    (result) => {
      const message = t(($) => $.training.moved);
      if (result) showUndo(message, result.token);
      else toast.success(message);
    },
    onSaved,
  );
}

function useDeleteEvent(id: string, { onSaved, showUndo }: EventFeedback) {
  const { t } = useTranslation();
  return useEventMutation(
    (scope?: EventScope) => deleteEvent(id, scope),
    (result) => {
      const message =
        result.count && result.count > 1
          ? t(($) => $.recurrence.removed, { count: result.count })
          : t(($) => $.training.deleted);
      showUndo(message, result.token);
    },
    onSaved,
  );
}

function useReopenEvent(id: string, { onSaved, showUndo }: EventFeedback) {
  const { t } = useTranslation();
  return useEventMutation(
    () => reopenEvent(id),
    (result) =>
      showUndo(
        t(($) => $.training.reopened),
        result.token,
      ),
    onSaved,
  );
}

export type EventAction = "saveResult" | "reschedule" | "remove" | "reopen";

/** `onClose` learns which action succeeded. */
export function useScheduledEventActions(
  id: string,
  onClose: (action: EventAction) => void,
) {
  const refresh = useRefreshEvents();
  const showUndo = useEventUndoToast(id);
  const feedback = (action: EventAction): EventFeedback => ({
    showUndo,
    onSaved: async () => {
      onClose(action);
      await refresh();
    },
  });
  const saveResult = useSaveEventResult(id, feedback("saveResult"));
  const reschedule = useRescheduleEvent(id, feedback("reschedule"));
  const remove = useDeleteEvent(id, feedback("remove"));
  const reopen = useReopenEvent(id, feedback("reopen"));
  const mutations = [saveResult, reschedule, remove, reopen];
  return {
    saveResult,
    reschedule,
    remove,
    reopen,
    isPending: mutations.some((mutation) => mutation.isPending),
    isError: mutations.some((mutation) => mutation.isError),
    reset: () => mutations.forEach((mutation) => mutation.reset()),
  };
}
