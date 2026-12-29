import { CircleExclamation, CrownDiamond } from "@gravity-ui/icons";
import { Alert, Button } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { Subscription } from "@/entities/subscription/api/subscriptionQueryOptions";

import { subscriptionDate } from "@/features/subscription/lib/subscriptionSettings";

type Props = {
  subscription: Subscription;
  pending: boolean;
  resume: () => void;
};

export function SubscriptionStatusAlert({
  subscription,
  pending,
  resume,
}: Props) {
  const { t, i18n } = useTranslation();
  const pastDue = subscription.status === "pastDue";
  const cancelled = subscription.status === "cancelled";
  return (
    <div className="flex w-full flex-col gap-3">
      <Alert
        status={pastDue ? "danger" : "accent"}
        className={pastDue ? "gap-2 alert-danger-soft" : "flex-wrap"}
      >
        <Alert.Indicator className={pastDue ? "p-0.5" : undefined}>
          {pastDue ? (
            <CircleExclamation className="size-4" aria-hidden="true" />
          ) : undefined}
        </Alert.Indicator>
        <Alert.Content
          className={pastDue ? "max-w-payment-alert-copy min-w-0" : undefined}
        >
          <Alert.Title>
            {pastDue
              ? t(($) => $.subscription.paymentFailed)
              : t(($) => $.subscription.endsOn, {
                  date: subscriptionDate(subscription.paidUntil, i18n.language),
                })}
          </Alert.Title>
          <Alert.Description className={pastDue ? "leading-6" : undefined}>
            {pastDue
              ? t(($) => $.subscription.paymentDue, {
                  date: subscriptionDate(
                    subscription.graceEndsAt,
                    i18n.language,
                  ),
                })
              : t(($) => $.subscription.cancelledDescription)}
          </Alert.Description>
        </Alert.Content>
        {cancelled && (
          <Button
            size="sm"
            variant="secondary"
            className="w-full sm:w-auto"
            isPending={pending}
            isDisabled={pending}
            onPress={resume}
          >
            <CrownDiamond className="size-4" aria-hidden="true" />
            {t(($) => $.subscription.resume)}
          </Button>
        )}
      </Alert>
    </div>
  );
}
