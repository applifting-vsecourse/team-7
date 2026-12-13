import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  chooseActiveDog,
  subscriptionQueryOptions,
  updateSubscription,
  type Subscription,
  type SubscriptionAction,
} from "@/entities/subscription/api/subscriptionQueryOptions";

import { reconcileSubscriptionGoals } from "@/features/subscription/api/subscriptionMutations";

type OnSaved = (saved: Subscription) => void | Promise<void>;

export function useUpdateSubscription(onSaved: OnSaved) {
  return useMutation({
    mutationFn: ({
      action,
      billingPeriod,
    }: {
      action: SubscriptionAction;
      billingPeriod?: Subscription["billingPeriod"];
    }) => updateSubscription(action, billingPeriod),
    onSuccess: onSaved,
  });
}

export function useChooseActiveDog(onSaved: OnSaved) {
  return useMutation({
    mutationFn: chooseActiveDog,
    onSuccess: onSaved,
  });
}

export function useReconcileSubscriptionGoals() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (_userId: string) => reconcileSubscriptionGoals(),
    retry: 2,
    onSuccess: async (data, userId) => {
      const { queryKey } = subscriptionQueryOptions(userId);
      await client.cancelQueries({ queryKey, exact: true });
      // Another tab or request may already have applied this transition.
      client.setQueryData(queryKey, (current) =>
        current?.isPlus || (current?.pausedGoals && !data.pausedGoals)
          ? current
          : data,
      );
    },
  });
}
