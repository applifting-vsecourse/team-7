import { useMutation, useQueryClient } from "@tanstack/react-query";

import { subscriptionQueryOptions } from "@/features/settings/api/subscriptionQueryOptions";

import { addDog } from "../api/dogMutations";
import { dogsQueryOptions } from "../api/dogsQueryOptions";

export function useAddDog(userId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: addDog,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: dogsQueryOptions(userId).queryKey,
        }),
        queryClient.invalidateQueries({
          queryKey: subscriptionQueryOptions(userId).queryKey,
        }),
      ]),
  });
}
