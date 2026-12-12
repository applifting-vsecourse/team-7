import { useState } from "react";
import { toast } from "@heroui/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import {
  applySubscription,
  subscriptionQueryOptions,
  type SubscriptionAction,
} from "@/entities/subscription/api/subscriptionQueryOptions";
import { type BillingPeriod } from "@/entities/subscription/components/PlanOptions";
import { useUpdateSubscription } from "@/entities/subscription/hooks/useSubscriptionMutations";

export function useSubscriptionSettings(userId: string) {
  const { t } = useTranslation();
  const query = useQuery(subscriptionQueryOptions(userId));
  const client = useQueryClient();
  const [dialog, setDialog] = useState<"payment" | "card" | "cancel" | null>(
    null,
  );
  const [outcome, setOutcome] = useState("success");
  // A declined first payment charges nothing and changes nothing (Figma M11).
  const [declined, setDeclined] = useState(false);
  const [period, setPeriod] = useState<BillingPeriod>("yearly");
  const mutation = useUpdateSubscription((saved) => {
    void applySubscription(client, userId, saved);
    setDialog(null);
    if (saved.status !== "pastDue") {
      toast.success(t(($) => $.subscription.saved));
    }
  });
  const act = (action: SubscriptionAction) => {
    if (!mutation.isPending) {
      mutation.mutate({
        action,
        billingPeriod:
          action === "pay" || action === "trial" ? period : undefined,
      });
    }
  };
  const open = (next: typeof dialog) => {
    mutation.reset();
    setPeriod(query.data?.billingPeriod ?? "yearly");
    setOutcome("success");
    setDeclined(false);
    setDialog(next);
  };
  const close = () => {
    if (!mutation.isPending) setDialog(null);
  };
  const submit = () => {
    if (dialog === "payment" && outcome === "failure") setDeclined(true);
    else if (dialog === "cancel") act("cancel");
    else if (outcome === "failure") act("failPayment");
    else if (dialog === "card") act("changeCard");
    else act("pay");
  };
  return {
    query,
    dialog,
    outcome,
    declined,
    period,
    setPeriod,
    act,
    open,
    close,
    submit,
    pending: mutation.isPending,
    failed: mutation.isError,
    changeOutcome: (value: string) => {
      setOutcome(value);
      setDeclined(false);
    },
  };
}
