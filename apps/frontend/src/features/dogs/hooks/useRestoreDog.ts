import { toast } from "@heroui/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import type { Dog } from "@/entities/dog/api/dogsQueryOptions";
import { subscriptionQueryOptions } from "@/entities/subscription/api/subscriptionQueryOptions";

import { useSession } from "@/features/auth/hooks/useSession";
import { restoreDog } from "@/features/dogs/api/dogMutations";

import {
  invalidateArchivedDogs,
  invalidateDog,
  invalidateDogListings,
} from "./useDogProfileMutation";

/** Restores an archived dog and confirms it with a toast. */
export function useRestoreDog() {
  const { t } = useTranslation();
  const { user } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: Pick<Dog, "id" | "name">) => restoreDog(id),
    onSuccess: async (_result, dog) => {
      toast.success(
        t(($) => $.dogArchive.restoredToast, { name: dog.name }),
        {
          description: t(($) => $.dogArchive.restoredHint),
        },
      );
      // Calendar and library counts refresh in the background; the caller only
      // waits for what the current page shows, so its button doesn't stay
      // pending on unrelated queries (nor invite a second restore meanwhile).
      void invalidateDogListings(client, user?.id);
      // Dog counts drive the limits (Add dog / Restore), so refresh them too.
      await Promise.all([
        invalidateDog(client, user?.id),
        invalidateArchivedDogs(client, user?.id),
        client.invalidateQueries({
          queryKey: subscriptionQueryOptions(user?.id).queryKey,
        }),
      ]);
    },
  });
}
