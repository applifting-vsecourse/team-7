import { toast } from "@heroui/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { HTTPError } from "ky";
import { useTranslation } from "react-i18next";

import { api } from "@/lib/api-client";

import { useSession } from "@/features/auth/hooks/useSession";
import { selectedDogIdsAtom } from "@/features/dogs/atoms/selectedDogIdsAtom";
import { eventsKey } from "@/features/events/api/eventsQueryOptions";

/** US-011: copies a week's plan to the next week in one tap. */
export function useCopyWeek(onCopied: () => void) {
  const { user } = useSession();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  // The recap shows the selected dogs, so only their plan is copied.
  const dogIds = useAtomValue(selectedDogIdsAtom);
  return useMutation({
    mutationFn: (weekStart: string) =>
      api
        .post("events/copy-week", {
          json: {
            weekStart,
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            ...(dogIds && { dogIds }),
          },
        })
        .json<{ created: number }>(),
    onSuccess: async ({ created }) => {
      if (created > 0) {
        toast.success(t(($) => $.weeklyRecap.copied));
        onCopied();
      } else {
        toast(t(($) => $.weeklyRecap.nothingToCopy));
      }
      await queryClient.invalidateQueries({ queryKey: eventsKey(user?.id) });
    },
    onError: async (error) => {
      // 409: the week got a plan meanwhile, e.g. in another tab.
      const planned =
        error instanceof HTTPError && error.response.status === 409;
      toast.danger(
        planned
          ? t(($) => $.weeklyRecap.alreadyPlanned)
          : t(($) => $.training.error),
      );
      if (planned) {
        await queryClient.invalidateQueries({ queryKey: eventsKey(user?.id) });
      }
    },
  });
}
