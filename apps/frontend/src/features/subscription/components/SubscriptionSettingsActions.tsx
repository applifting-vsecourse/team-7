import { CircleXmark, CrownDiamond } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { Subscription } from "@/entities/subscription/api/subscriptionQueryOptions";

import type { useSubscriptionSettings } from "@/features/subscription/hooks/useSubscriptionSettings";

type Props = Pick<
  ReturnType<typeof useSubscriptionSettings>,
  "pending" | "act" | "open"
> & { subscription: Subscription };

export function SubscriptionSettingsActions({
  subscription,
  pending,
  act,
  open,
}: Props) {
  const { t } = useTranslation();
  const free = subscription.status === "free";
  const trial = subscription.status === "trial";
  return (
    <div className="flex w-full flex-col gap-3 sm:flex-row">
      {free || trial ? (
        <Button
          size="sm"
          variant="secondary"
          className="w-full text-accent sm:w-auto"
          isDisabled={pending}
          isPending={pending}
          onPress={() =>
            free && !subscription.trialUsed ? act("trial") : open("payment")
          }
        >
          <CrownDiamond className="size-4" aria-hidden="true" />
          {free && !subscription.trialUsed
            ? t(($) => $.subscription.tryPlus)
            : t(($) => $.subscription.pay)}
        </Button>
      ) : (
        <>
          <Button
            size="sm"
            variant="secondary"
            className="w-full sm:w-auto"
            onPress={() => open("card")}
          >
            {t(($) => $.subscription.changeCard)}
          </Button>
          <Button
            size="sm"
            variant="danger-soft"
            className="w-full sm:w-auto"
            onPress={() => open("cancel")}
          >
            <CircleXmark className="size-4" aria-hidden="true" />
            {t(($) => $.subscription.cancel)}
          </Button>
        </>
      )}
    </div>
  );
}
