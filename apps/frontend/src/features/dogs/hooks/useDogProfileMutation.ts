import {
  type QueryClient,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { disciplinesKey } from "@/entities/discipline/api/disciplinesQueryOptions";
import { dogProfileKey } from "@/entities/dog/api/dogProfileQueryOptions";
import {
  archivedDogsQueryOptions,
  dogsQueryOptions,
} from "@/entities/dog/api/dogsQueryOptions";
import {
  eventsKey,
  planningExercisesKey,
} from "@/entities/event/api/eventsQueryOptions";
import { onboardingKey } from "@/entities/onboarding/api/onboardingQueryOptions";
import { subscriptionQueryOptions } from "@/entities/subscription/api/subscriptionQueryOptions";
import { subscriptionError } from "@/entities/subscription/hooks/subscriptionError";
import { usePlusOffer } from "@/entities/subscription/hooks/useSubscription";

import { useSession } from "@/features/auth/hooks/useSession";

/** The dog's own queries: what a dog page and the sidebar show. */
export function invalidateDog(client: QueryClient, userId?: string) {
  return Promise.all([
    client.invalidateQueries({ queryKey: dogProfileKey(userId) }),
    client.invalidateQueries({ queryKey: dogsQueryOptions(userId).queryKey }),
    // The tour follows the dog's setup (e.g. the first exercise of an own discipline).
    client.invalidateQueries({ queryKey: onboardingKey(userId) }),
  ]);
}

/** Queries that only list the dog: its calendar events and library counts. */
export function invalidateDogListings(client: QueryClient, userId?: string) {
  return Promise.all([
    client.invalidateQueries({ queryKey: eventsKey(userId) }),
    client.invalidateQueries({ queryKey: planningExercisesKey(userId) }),
    client.invalidateQueries({ queryKey: disciplinesKey(userId) }),
  ]);
}

/** Archiving, restoring or deleting also changes the archive list. */
export function invalidateArchivedDogs(client: QueryClient, userId?: string) {
  return client.invalidateQueries({
    queryKey: archivedDogsQueryOptions(userId).queryKey,
  });
}

/** All profile writes refresh both the dog and the library's assignment counts. */
export function useDogProfileMutation<T = void, TResult = unknown>(
  action: (variables: T) => Promise<TResult>,
  { changesArchive = false } = {},
) {
  const { user } = useSession();
  const client = useQueryClient();
  const offer = usePlusOffer();
  const mutation = useMutation({
    mutationFn: action,
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({
          queryKey: subscriptionQueryOptions(user?.id).queryKey,
        }),
        invalidateDog(client, user?.id),
        invalidateDogListings(client, user?.id),
        changesArchive && invalidateArchivedDogs(client, user?.id),
      ]),
  });
  // A limit error opens the Plus offer; getting Plus retries inside the
  // caller's promise, so its follow-up (toast, closing, tour) still runs.
  const mutateAsync = async (variables: T): Promise<TResult> => {
    try {
      return await mutation.mutateAsync(variables);
    } catch (error) {
      const code = subscriptionError(error);
      if (code !== "goalLimit" && code !== "dogLimit") throw error;
      await new Promise<void>((resolve, reject) =>
        offer({
          reason: code === "goalLimit" ? "goals" : "dogs",
          onSuccess: resolve,
          onDismiss: () => reject(error),
        }),
      );
      return mutation.mutateAsync(variables);
    }
  };
  return {
    ...mutation,
    mutateAsync,
    mutate: (variables: T) => void mutateAsync(variables).catch(() => {}),
  };
}
