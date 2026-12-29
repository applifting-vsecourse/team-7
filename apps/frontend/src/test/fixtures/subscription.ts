import type { z } from "zod";

import type { subscriptionSchema } from "@/entities/subscription/api/subscriptionQueryOptions";

type SubscriptionInput = z.input<typeof subscriptionSchema>;
type SubscriptionFixture = SubscriptionInput & { pausedGoals: number };

export function createPlusSubscription(
  overrides: Partial<SubscriptionFixture> = {},
): SubscriptionFixture {
  return {
    status: "active",
    isPlus: true,
    needsDogChoice: false,
    activeDogId: null,
    dogs: 1,
    goals: 0,
    billingPeriod: "yearly",
    trialUsed: true,
    paidUntil: "2099-12-01T00:00:00.000Z",
    trialEndsAt: null,
    graceEndsAt: null,
    retryAt: null,
    cardLast4: "4242",
    freeDogLimit: 1,
    dogLimit: 5,
    plusDogLimit: 5,
    goalLimit: null,
    pausedGoals: 0,
    ...overrides,
  };
}

export function createFreeSubscription(
  overrides: Partial<SubscriptionFixture> = {},
): SubscriptionFixture {
  return createPlusSubscription({
    status: "free",
    isPlus: false,
    activeDogId: "dog",
    goals: 2,
    trialUsed: false,
    paidUntil: null,
    dogLimit: 1,
    goalLimit: 2,
    ...overrides,
  });
}
