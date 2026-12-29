import { useState } from "react";
import { Check, CrownDiamond } from "@gravity-ui/icons";
import { Alert, Button, Modal, toast } from "@heroui/react";
import { useTranslation } from "react-i18next";

import {
  type PaymentMethod,
  type Subscription,
} from "@/entities/subscription/api/subscriptionQueryOptions";
import { type PlusOffer } from "@/entities/subscription/atoms/plusOfferAtom";
import { planValues } from "@/entities/subscription/plans";

import { useUpdateSubscription } from "@/features/subscription/hooks/useSubscriptionMutations";

import { PaymentGateway } from "./PaymentGateway";
import { PlanOptions, type BillingPeriod } from "./PlanOptions";

export function PlusOfferDialog({
  offer,
  subscription,
  onClose,
  onSaved,
}: {
  offer: PlusOffer;
  subscription: Subscription;
  onClose: () => void;
  onSaved: (data: Subscription) => Promise<void>;
}) {
  const { t, i18n } = useTranslation();
  const [period, setPeriod] = useState<BillingPeriod>(
    subscription.billingPeriod,
  );
  const [checkout, setCheckout] = useState(false);
  const trialAvailable = !subscription.trialUsed && !subscription.isPlus;
  const mutation = useUpdateSubscription(async (data) => {
    await onSaved(data);
    onClose();
    if (data.isPlus) {
      if (!checkout && data.trialEndsAt) {
        toast.success(
          t(($) => $.limits.trialStarted, {
            date: new Intl.DateTimeFormat(i18n.language, {
              day: "numeric",
              month: "numeric",
              year: "numeric",
            }).format(new Date(data.trialEndsAt)),
          }),
        );
      }
      if (checkout) toast.success(t(($) => $.subscription.saved));
      offer.onSuccess?.();
    } else offer.onDismiss?.();
  });
  const submit = (method?: PaymentMethod) =>
    mutation.mutate({
      action: !checkout && trialAvailable ? "trial" : "pay",
      billingPeriod: period,
      method,
    });
  const dismiss = () => {
    onClose();
    offer.onDismiss?.();
  };
  if (checkout) {
    return (
      <PaymentGateway
        subscription={subscription}
        period={period}
        pending={mutation.isPending}
        failed={mutation.isError}
        onPay={submit}
        onCancel={dismiss}
      />
    );
  }
  const titles = {
    dogs: t(($) => $.limits.dogsTitle, {
      limit: subscription.plusDogLimit,
    }),
    goals: t(($) => $.limits.goalsTitle),
    videos: t(($) => $.limits.videosTitle),
    stats: t(($) => $.limits.statsTitle),
    renew: t(($) => $.subscription.pay),
  };
  const descriptions = {
    dogs: t(($) => $.limits.dogsDescription, {
      count: subscription.freeDogLimit,
      limit: subscription.plusDogLimit,
    }),
    goals: t(($) => $.limits.goalsDescription, {
      limit: subscription.goalLimit,
    }),
    videos: t(($) => $.limits.videosDescription),
    stats: t(($) => $.limits.statsDescription),
    renew: t(($) => $.limits.payDescription),
  };
  return (
    <Modal.Backdrop
      isOpen
      isDismissable={!mutation.isPending}
      isKeyboardDismissDisabled={mutation.isPending}
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) dismiss();
      }}
    >
      <Modal.Container scroll="outside">
        <Modal.Dialog className="bg-background sm:max-w-2xl">
          <Modal.CloseTrigger
            isDisabled={mutation.isPending}
            aria-label={t(($) => $.subscription.close)}
          />
          <Modal.Header>
            <Modal.Heading className="text-2xl font-semibold tracking-tight">
              {titles[offer.reason]}
            </Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-5">
            <p>{descriptions[offer.reason]}</p>
            {trialAvailable && (
              <ul className="flex flex-col gap-3">
                {[
                  t(($) => $.limits.unlimited, {
                    limit: subscription.plusDogLimit,
                  }),
                  t(($) => $.limits.videosBenefit),
                  t(($) => $.limits.statsBenefit),
                ].map((text) => (
                  <li key={text} className="flex items-center gap-3">
                    <Check
                      className="size-5 shrink-0 text-accent"
                      aria-hidden="true"
                    />
                    {text}
                  </li>
                ))}
              </ul>
            )}
            <PlanOptions
              value={period}
              onChange={setPeriod}
              isDisabled={mutation.isPending}
            />
            <p className="text-sm leading-6 text-muted">
              {trialAvailable
                ? t(($) => $.limits.trialTerms, planValues)
                : t(($) => $.limits.renewalTerms)}
            </p>
            {mutation.isError && (
              <Alert status="danger">
                <Alert.Content>
                  <Alert.Title>
                    {t(($) => $.subscription.saveError)}
                  </Alert.Title>
                </Alert.Content>
              </Alert>
            )}
          </Modal.Body>
          <Modal.Footer className="flex-wrap">
            <Button
              variant="secondary"
              className="flex-auto sm:flex-none"
              isDisabled={mutation.isPending}
              onPress={dismiss}
            >
              {t(($) => $.limits.notNow)}
            </Button>
            <Button
              className="flex-auto sm:flex-none"
              isPending={mutation.isPending}
              isDisabled={mutation.isPending}
              onPress={() => {
                if (!trialAvailable) setCheckout(true);
                else submit();
              }}
            >
              <CrownDiamond className="size-4" aria-hidden="true" />
              {trialAvailable
                ? t(($) => $.limits.startTrial, planValues)
                : t(($) => $.limits.continuePayment)}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
