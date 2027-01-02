import { Camera } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { SettingsSectionHeader } from "@/components/SettingsSectionHeader";
import type { Subscription } from "@/entities/subscription/api/subscriptionQueryOptions";
import { PlusPlanCard } from "@/entities/subscription/components/PlusPlanCard";
import { planValues } from "@/entities/subscription/plans";

import type { useSubscriptionSettings } from "@/features/subscription/hooks/useSubscriptionSettings";

type Props = Pick<
  ReturnType<typeof useSubscriptionSettings>,
  "pending" | "act" | "open"
> & {
  subscription: Subscription;
};

export function SubscriptionUpgrade({
  subscription,
  pending,
  act,
  open,
}: Props) {
  const { t } = useTranslation();
  const trialAvailable =
    subscription.status === "free" && !subscription.trialUsed;
  return (
    <section
      aria-labelledby="subscription-upgrade"
      className="flex w-full max-w-settings flex-col gap-6"
    >
      <SettingsSectionHeader
        id="subscription-upgrade"
        title={
          subscription.status === "trial"
            ? t(($) => $.subscription.pay)
            : t(($) => $.subscription.upgrade)
        }
        description={
          trialAvailable
            ? t(($) => $.subscription.upgradeTrial, planValues)
            : t(($) => $.subscription.upgradeDescription)
        }
      />
      <PlusPlanCard
        compact
        dogLimit={subscription.plusDogLimit}
        trialAvailable={trialAvailable}
        extraBenefit={{
          icon: Camera,
          text: t(($) => $.subscription.photoBenefit),
        }}
      >
        <Button
          size="lg"
          className="w-full sm:w-auto"
          isDisabled={pending}
          isPending={pending}
          onPress={() => (trialAvailable ? act("trial") : open("payment"))}
        >
          {trialAvailable
            ? t(($) => $.limits.startTrial, planValues)
            : t(($) => $.subscription.pay)}
        </Button>
      </PlusPlanCard>
    </section>
  );
}
