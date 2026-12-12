import { useMutation } from "@tanstack/react-query";

import {
  chooseActiveDog,
  updateSubscription,
  type Subscription,
  type SubscriptionAction,
} from "@/entities/subscription/api/subscriptionQueryOptions";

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
