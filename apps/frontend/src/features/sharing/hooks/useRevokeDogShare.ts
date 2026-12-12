import { toast } from "@heroui/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  dogShareQueryOptions,
  revokeDogShare,
  type DogShare,
  sharedKey,
} from "@/features/sharing/api/shareQueryOptions";

/** Stops sharing the dog: the link dies at once and a later share gets a new one. */
export function useRevokeDogShare(dogId: string) {
  const { t } = useTranslation();
  const { user } = useSession();
  const client = useQueryClient();
  const { queryKey } = dogShareQueryOptions(user?.id, dogId);
  return useMutation({
    mutationFn: () => revokeDogShare(dogId),
    onSuccess: async () => {
      // The dead link's cached public pages must not show again.
      const revoked = client.getQueryData<DogShare | null>(queryKey);
      if (revoked) client.removeQueries({ queryKey: sharedKey(revoked.token) });
      client.setQueryData(queryKey, null);
      // SH6: already confirmed, so no undo.
      toast.success(
        t(($) => $.sharing.stoppedToast),
        {
          description: t(($) => $.sharing.stoppedToastDescription),
        },
      );
      await client.invalidateQueries({ queryKey });
    },
  });
}
