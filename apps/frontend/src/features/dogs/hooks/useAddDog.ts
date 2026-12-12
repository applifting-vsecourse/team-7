import { useMutation, useQueryClient } from "@tanstack/react-query";

import { dogsQueryOptions } from "@/entities/dog/api/dogsQueryOptions";
import { subscriptionQueryOptions } from "@/entities/subscription/api/subscriptionQueryOptions";

import { addDog } from "@/features/dogs/api/dogMutations";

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
