import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useSession } from "@/features/auth/hooks/useSession";
import {
  createDogShare,
  dogShareQueryOptions,
} from "@/features/sharing/api/shareQueryOptions";

/** Creates the dog's public link, or returns the one it already has. */
export function useCreateDogShare(dogId: string) {
  const { user } = useSession();
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => createDogShare(dogId),
    onSuccess: (created) =>
      client.setQueryData(
        dogShareQueryOptions(user?.id, dogId).queryKey,
        created,
      ),
  });
}
