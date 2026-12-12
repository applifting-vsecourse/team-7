import type { RepeatRule } from "../schemas/scheduleSchema";
import { toast } from "@heroui/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import { api } from "@/lib/api-client";

import { useSession } from "@/features/auth/hooks/useSession";
import { dogProfileKey } from "@/features/dogs/api/dogProfileQueryOptions";

import { eventsKey } from "../api/eventsQueryOptions";
import { isDuplicateTimeError } from "./useMoveEvent";

export type EventAction =
  // A lesson with a trainer is completed without a rating or note.
  | {
      type: "result";
      rating?: number;
      note?: string;
      successfulAttempts?: number | null;
      totalAttempts?: number | null;
      elapsedSeconds?: number | null;
    }
  | {
      type: "schedule";
      startsAt: string;
      durationMinutes: number;
      timeZone: string;
      repeat?: RepeatRule | null;
      scope?: "single" | "following";
    }
  | { type: "delete"; scope?: "single" | "following" }
  | { type: "reopen" };

export function useEventAction(id: string, onClose: () => void) {
  const { user } = useSession();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const path = `events/${encodeURIComponent(id)}`;
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: eventsKey(user?.id) }),
      queryClient.invalidateQueries({ queryKey: dogProfileKey(user?.id) }),
    ]);
  const undo = useMutation({
    mutationFn: (token: string) =>
      api.post(`${path}/undo`, { json: { token } }),
    onSuccess: async () => {
      await refresh();
      toast.success(t(($) => $.training.restored));
    },
  });
  const showUndo = (message: string, token: string) => {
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
  return useMutation({
    mutationFn: async (action: EventAction) => {
      if (action.type === "delete") {
        return z
          .object({ token: z.string(), count: z.number().optional() })
          .parse(
            await api
              .delete(path, {
                searchParams: { scope: action.scope ?? "single" },
              })
              .json(),
          );
      }
      if (action.type === "reopen") {
        return z
          .object({ token: z.string(), count: z.number().optional() })
          .parse(await api.post(`${path}/reopen`).json());
      }
      const { type, ...body } = action;
      const response = await api
        .patch(`${path}/${type}`, { json: body })
        .json();
      const undoResult = z
        .object({ token: z.string(), count: z.number().optional() })
        .safeParse(response);
      return undoResult.success ? undoResult.data : null;
    },
    onSuccess: async (result, action) => {
      // The toast lives beyond the event tile that invalidation may unmount.
      if (result) {
        showUndo(
          action.type === "delete"
            ? result.count && result.count > 1
              ? t(($) => $.recurrence.removed, { count: result.count })
              : t(($) => $.training.deleted)
            : action.type === "schedule"
              ? t(($) => $.training.moved)
              : t(($) => $.training.reopened),
          result.token,
        );
      } else {
        toast.success(
          action.type === "schedule"
            ? t(($) => $.training.moved)
            : t(($) => $.training.saved),
        );
      }
      onClose();
      await refresh();
    },
  });
}
