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
import {
  dogChoicesQueryOptions,
  subscriptionQueryOptions,
} from "@/entities/subscription/api/subscriptionQueryOptions";
import { subscriptionError } from "@/entities/subscription/hooks/subscriptionError";
import { usePlusOffer } from "@/entities/subscription/hooks/useSubscription";

import { useSession } from "@/features/auth/hooks/useSession";

const keys = {
  subscription: (userId?: string) => subscriptionQueryOptions(userId).queryKey,
  // The Free dog picker: names, avatars and unfinished goals.
  dogChoices: (userId?: string) => dogChoicesQueryOptions(userId).queryKey,
  dog: dogProfileKey,
  dogs: (userId?: string) => dogsQueryOptions(userId).queryKey,
  archive: (userId?: string) => archivedDogsQueryOptions(userId).queryKey,
  onboarding: onboardingKey,
  // Includes the overview, which lives under the events key.
  events: eventsKey,
  planning: (userId?: string) => planningExercisesKey(userId),
  library: disciplinesKey,
};
export type DogQuery = keyof typeof keys;

/** Name, breed, birth date: the calendar, library and dog picker show them. */
export const DOG_DETAILS: DogQuery[] = [
  "dog",
  "dogs",
  "dogChoices",
  "events",
  "library",
];
/** What the dog trains: its page, library counts, planning and the tour. */
export const DOG_PLAN: DogQuery[] = [
  "dog",
  "library",
  "planning",
  "onboarding",
];
/** Goals in progress count towards the Free limit. */
export const DOG_GOALS: DogQuery[] = [
  ...DOG_PLAN,
  "subscription",
  "dogChoices",
];
/** Removals also drop the future sessions of what is no longer assigned. */
export const DOG_PLAN_REMOVAL: DogQuery[] = [...DOG_GOALS, "events"];
export const EXERCISE_REMOVAL: DogQuery[] = [...DOG_PLAN, "events"];
/** Either status pauses or resumes the dog's sessions. */
export const EXERCISE_STATUS: DogQuery[] = ["dog", "planning", "events"];
/** A goal's status also changes the Free goal count and completed goals. */
export const GOAL_STATUS: DogQuery[] = [
  ...EXERCISE_STATUS,
  "library",
  "subscription",
  "dogChoices",
];
/**
 * Archiving, restoring or deleting changes every list the dog appears in.
 * On Free it can change the active dog, so call it without a `dogId`.
 */
export const DOG_LIFECYCLE: DogQuery[] = [
  ...DOG_PLAN_REMOVAL,
  "dogs",
  "archive",
];

/** `dogId` narrows the dog's own queries and planning exercises to that dog. */
export function invalidateDogQueries(
  client: QueryClient,
  userId: string | undefined,
  affects: DogQuery[],
  dogId?: string,
) {
  return Promise.all(
    affects.map((query) =>
      client.invalidateQueries({
        queryKey:
          dogId && (query === "dog" || query === "planning")
            ? [...keys[query](userId), dogId]
            : keys[query](userId),
      }),
    ),
  );
}

/** A dog write that refreshes only the queries it `affects`. */
export function useDogProfileMutation<T = void, TResult = unknown>(
  action: (variables: T) => Promise<TResult>,
  affects: DogQuery[],
  dogId?: string,
) {
  const { user } = useSession();
  const client = useQueryClient();
  const offer = usePlusOffer();
  const mutation = useMutation({
    mutationFn: action,
    onSuccess: () => invalidateDogQueries(client, user?.id, affects, dogId),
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
