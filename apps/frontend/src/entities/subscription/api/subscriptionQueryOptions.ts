import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { z } from "zod";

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
import { paymentsQueryOptions } from "@/entities/subscription/api/paymentsQueryOptions";
import {
  cancellationPayload,
  type Cancellation,
} from "@/entities/subscription/cancellation";
import i18n from "@/i18n";
import { api } from "@/lib/api-client";

export const subscriptionSchema = z.object({
  status: z.enum(["free", "trial", "active", "cancelled", "pastDue"]),
  trialEndsAt: z.string().nullable(),
  paidUntil: z.string().nullable(),
  trialUsed: z.boolean(),
  graceEndsAt: z.string().nullable(),
  retryAt: z.string().nullable(),
  cardLast4: z.string(),
  dogs: z.number(),
  freeDogLimit: z.number().int().positive(),
  dogLimit: z.number().int().positive(),
  plusDogLimit: z.number().int().positive(),
  goals: z.number(),
  goalLimit: z.number().int().positive().nullable(),
  // Goals in progress this response paused (Free over the goal limit).
  pausedGoals: z.number().int().nonnegative().default(0),
  isPlus: z.boolean(),
  needsDogChoice: z.boolean(),
  activeDogId: z.string().nullable(),
  billingPeriod: z.enum(["yearly", "monthly"]),
});

export type Subscription = z.infer<typeof subscriptionSchema>;
export type PaymentMethod = "card" | "bank" | "apple" | "google";
export type SubscriptionAction =
  | "trial"
  | "pay"
  | "failPayment"
  | "cancel"
  | "resume"
  | "changeCard";

export const subscriptionQueryOptions = (userId: string | undefined) =>
  queryOptions({
    queryKey: ["subscription", userId],
    enabled: Boolean(userId),
    refetchInterval: 30_000,
    queryFn: async ({ signal }) =>
      subscriptionSchema.parse(
        await api.get("users/me/subscription", { signal }).json(),
      ),
  });

export async function updateSubscription(
  action: SubscriptionAction,
  billingPeriod?: "yearly" | "monthly",
  cancellation?: Cancellation,
  method?: PaymentMethod,
) {
  return subscriptionSchema.parse(
    await api
      .post("users/me/subscription", {
        headers: { "Accept-Language": i18n.resolvedLanguage ?? "cs" },
        json: {
          action,
          ...(action === "pay" && method ? { method } : {}),
          ...(billingPeriod ? { billingPeriod } : {}),
          ...(action === "cancel" && cancellation
            ? cancellationPayload(cancellation)
            : {}),
        },
      })
      .json(),
  );
}

export async function chooseActiveDog(dogId: string) {
  return subscriptionSchema.parse(
    await api
      .post("users/me/subscription/active-dog", { json: { dogId } })
      .json(),
  );
}

export const dogChoicesQueryOptions = (userId: string | undefined) =>
  queryOptions({
    queryKey: ["subscriptionDogChoices", userId],
    enabled: Boolean(userId),
    queryFn: async ({ signal }) =>
      z
        .array(
          z.object({
            id: z.string(),
            name: z.string(),
            breed: z.string().nullable(),
            avatarVersion: z.string().nullable(),
            unfinishedGoals: z.number(),
          }),
        )
        .parse(
          await api.get("users/me/subscription/dog-choices", { signal }).json(),
        ),
  });

/**
 * After any subscription change: store the new state and refetch what the
 * plan gates — dogs, plans, planning and stats, goal statuses, videos and dog choices.
 */
export async function applySubscription(
  client: QueryClient,
  userId: string,
  data: Subscription,
) {
  const { queryKey } = subscriptionQueryOptions(userId);
  await client.cancelQueries({ queryKey, exact: true });
  // Keep the write's one-time pausedGoals count until the next regular read.
  const previous = client.getQueryData<Subscription>(queryKey);
  client.setQueryData(queryKey, data);
  if (previous?.paidUntil !== data.paidUntil || data.status === "pastDue") {
    void client.invalidateQueries({
      queryKey: paymentsQueryOptions(userId).queryKey,
    });
  }
  const gated = [
    dogsQueryOptions(userId).queryKey,
    archivedDogsQueryOptions(userId).queryKey,
    dogProfileKey(userId),
    eventsKey(userId),
    planningExercisesKey(userId),
    disciplinesKey(userId),
    dogChoicesQueryOptions(userId).queryKey,
    ["sessionVideos", userId],
    ["videoPlayback", userId],
  ];
  await Promise.all(
    gated.map((key) => client.invalidateQueries({ queryKey: key })),
  );
}
