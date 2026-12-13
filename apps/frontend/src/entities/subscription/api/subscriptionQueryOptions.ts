import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api-client";

export const subscriptionSchema = z.object({
  status: z.enum(["free", "trial", "active", "cancelled", "pastDue"]),
  trialEndsAt: z.string().nullable(),
  paidUntil: z.string().nullable(),
  trialUsed: z.boolean(),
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
) {
  return subscriptionSchema.parse(
    await api
      .post("users/me/subscription", {
        json: { action, ...(billingPeriod ? { billingPeriod } : {}) },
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
 * After any subscription change: store the new state and refetch everything,
 * because dogs, plans, videos and stats are all gated by the plan.
 */
export async function applySubscription(
  client: QueryClient,
  userId: string,
  data: Subscription,
) {
  const { queryKey } = subscriptionQueryOptions(userId);
  await client.cancelQueries({ queryKey, exact: true });
  client.setQueryData(queryKey, data);
  // Keep the write's one-time pausedGoals count until the next regular read.
  await client.invalidateQueries({
    predicate: (query) => query.queryKey[0] !== queryKey[0],
  });
}
