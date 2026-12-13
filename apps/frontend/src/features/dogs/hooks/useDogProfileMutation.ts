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

const keys = {
  subscription: (userId?: string) => subscriptionQueryOptions(userId).queryKey,
  dog: dogProfileKey,
  dogs: (userId?: string) => dogsQueryOptions(userId).queryKey,
  archive: (userId?: string) => archivedDogsQueryOptions(userId).queryKey,
  // The tour follows the dog's setup (e.g. the first exercise of an own discipline).
  onboarding: onboardingKey,
  // Includes the overview, which lives under the events key.
  events: eventsKey,
  planning: (userId?: string) => planningExercisesKey(userId),
  library: disciplinesKey,
};
export type DogQuery = keyof typeof keys;

/** Name, breed, birth date: the calendar and library show the dog's name too. */
export const DOG_DETAILS: DogQuery[] = ["dog", "dogs", "events", "library"];
/**
 * Disciplines, goals, exercises and their statuses: removals drop future
 * sessions, goals count towards the Free limits and the tour follows them.
 */
export const DOG_PLAN: DogQuery[] = [
  "subscription",
  "dog",
  "dogs",
  "onboarding",
  "events",
  "planning",
  "library",
];
/** Archiving or deleting also changes the archive list. */
export const DOG_LIFECYCLE: DogQuery[] = [...DOG_PLAN, "archive"];

export function invalidateDogQueries(
  client: QueryClient,
  userId: string | undefined,
  affects: DogQuery[],
) {
  return Promise.all(
    affects.map((query) =>
      client.invalidateQueries({ queryKey: keys[query](userId) }),
    ),
  );
}

/** A dog write that refreshes only the queries it `affects`. */
export function useDogProfileMutation<T = void, TResult = unknown>(
  action: (variables: T) => Promise<TResult>,
  affects: DogQuery[],
) {
  const { user } = useSession();
  const client = useQueryClient();
  const offer = usePlusOffer();
  const mutation = useMutation({
    mutationFn: action,
    onSuccess: () => invalidateDogQueries(client, user?.id, affects),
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
