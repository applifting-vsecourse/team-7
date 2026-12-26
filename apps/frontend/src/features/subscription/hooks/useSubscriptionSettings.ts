import { useState } from "react";
import { toast } from "@heroui/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import {
  applySubscription,
  subscriptionQueryOptions,
  type Subscription,
  type SubscriptionAction,
} from "@/entities/subscription/api/subscriptionQueryOptions";
import {
  noReason,
  type Cancellation,
} from "@/entities/subscription/cancellation";

import { useUpdateSubscription } from "./useSubscriptionMutations";

export function useSubscriptionSettings(userId: string) {
  const { t } = useTranslation();
  const query = useQuery(subscriptionQueryOptions(userId));
  const client = useQueryClient();
  const [dialog, setDialog] = useState<"payment" | "card" | "cancel" | null>(
    null,
  );
  const [outcome, setOutcome] = useState("success");
  // Optional answer to "why are you cancelling Plus?" (#196). Closing the
  // dialog keeps the draft; only a successful cancellation clears it.
  const [cancellation, setCancellation] = useState<Cancellation>(noReason);
  const mutation = useUpdateSubscription((saved) => {
    void applySubscription(client, userId, saved);
    setDialog(null);
    if (saved.status === "cancelled") setCancellation(noReason);
    if (saved.status !== "pastDue") {
      toast.success(t(($) => $.subscription.saved));
    }
  });
  const act = (action: SubscriptionAction) => {
    if (!mutation.isPending) {
      mutation.mutate({
        action,
        billingPeriod:
          action === "trial" ? query.data?.billingPeriod : undefined,
        cancellation: action === "cancel" ? cancellation : undefined,
      });
    }
  };
  const open = (next: typeof dialog) => {
    mutation.reset();
    setOutcome("success");
    setDialog(next);
  };
  const close = () => {
    if (!mutation.isPending) setDialog(null);
  };
  const submit = () => {
    if (dialog === "cancel") act("cancel");
    else if (outcome === "failure") act("failPayment");
    else if (dialog === "card") act("changeCard");
  };
  return {
    query,
    dialog,
    outcome,
    savePayment: (saved: Subscription) =>
      applySubscription(client, userId, saved),
    cancellation,
    setCancellation,
    act,
    open,
    close,
    submit,
    pending: mutation.isPending,
    failed: mutation.isError,
    changeOutcome: setOutcome,
  };
}
