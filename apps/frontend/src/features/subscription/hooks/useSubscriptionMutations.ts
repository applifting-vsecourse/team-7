import { useMutation } from "@tanstack/react-query";

import {
  chooseActiveDog,
  updateSubscription,
  type Subscription,
  type PaymentMethod,
  type SubscriptionAction,
} from "@/entities/subscription/api/subscriptionQueryOptions";
import type { Cancellation } from "@/entities/subscription/cancellation";

type OnSaved = (saved: Subscription) => void | Promise<void>;

export function useUpdateSubscription(onSaved: OnSaved) {
  return useMutation({
    mutationFn: ({
      action,
      billingPeriod,
      cancellation,
      method,
    }: {
      action: SubscriptionAction;
      billingPeriod?: Subscription["billingPeriod"];
      cancellation?: Cancellation;
      method?: PaymentMethod;
    }) => updateSubscription(action, billingPeriod, cancellation, method),
    onSuccess: onSaved,
  });
}

export function useChooseActiveDog(onSaved: OnSaved) {
  return useMutation({
    mutationFn: chooseActiveDog,
    onSuccess: onSaved,
  });
}
