import { Button, Chip } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { useSubscriptionSettings } from "@/features/subscription/hooks/useSubscriptionSettings";
import {
  subscriptionDate,
  subscriptionSummaryRows,
} from "@/features/subscription/lib/subscriptionSettings";

import { FreePlanUsage } from "./FreePlanUsage";
import { PaymentHistory } from "./PaymentHistory";
import { PlusOfferDialog } from "./PlusOfferDialog";
import { SubscriptionSaveError } from "./SubscriptionSaveError";
import { SubscriptionSettingsActions } from "./SubscriptionSettingsActions";
import { SubscriptionSettingsDialog } from "./SubscriptionSettingsDialog";
import { SubscriptionStatusAlert } from "./SubscriptionStatusAlert";
import { SubscriptionUpgrade } from "./SubscriptionUpgrade";

export function SubscriptionSettings({ userId }: { userId: string }) {
  const { t, i18n } = useTranslation();
  const settings = useSubscriptionSettings(userId);
  const { query, pending, failed, dialog, act, open } = settings;
  const s = query.data;
  if (query.isPending) {
    return (
      <p role="status" className="text-sm text-muted">
        {t(($) => $.settings.loading)}
      </p>
    );
  }
  if (query.isError || !s) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="text-danger">
          {t(($) => $.subscription.loadError)}
        </p>
        <Button variant="secondary" onPress={() => void query.refetch()}>
          {t(($) => $.dogs.retry)}
        </Button>
      </div>
    );
  }
  const cancelled = s.status === "cancelled";
  const pastDue = s.status === "pastDue";
  const free = s.status === "free";
  const trial = s.status === "trial";
  const upgrade = free || trial;
  return (
    <>
      <section
        aria-labelledby="subscription-heading"
        className="flex w-full max-w-settings flex-col items-start gap-6"
      >
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
            <h2
              id="subscription-heading"
              className="text-xl leading-7 font-semibold tracking-tight"
            >
              {t(($) => $.subscription.yourPlan)}
            </h2>
            <Chip color={free ? "default" : "accent"} variant="soft" size="lg">
              <Chip.Label>
                {free
                  ? t(($) => $.subscription.free)
                  : t(($) => $.subscription.plusName)}
              </Chip.Label>
            </Chip>
          </div>
          {!cancelled && (
            <p className="text-sm leading-6 text-muted">
              {free
                ? s.dogs >= s.freeDogLimit &&
                  s.goalLimit !== null &&
                  s.goals >= s.goalLimit
                  ? t(($) => $.subscription.limitsReached)
                  : t(($) => $.subscription.freeDescription)
                : trial
                  ? t(($) => $.subscription.trialDescription, {
                      date: subscriptionDate(s.trialEndsAt, i18n.language),
                    })
                  : t(($) => $.subscription.activeDescription)}
            </p>
          )}
        </div>
        {(cancelled || pastDue) && (
          <SubscriptionStatusAlert
            subscription={s}
            pending={pending}
            resume={() => act("resume")}
          />
        )}
        {free ? (
          <FreePlanUsage subscription={s} />
        ) : (
          <dl className="flex w-full flex-col gap-2 text-base leading-7">
            {subscriptionSummaryRows(s, t, i18n.language).map(
              ([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted">{label}</dt>
                  <dd className="text-right font-medium">{value}</dd>
                </div>
              ),
            )}
          </dl>
        )}
        {!cancelled && !upgrade && <SubscriptionSettingsActions open={open} />}
      </section>
      {upgrade && (
        <SubscriptionUpgrade
          subscription={s}
          pending={pending}
          act={act}
          open={open}
        />
      )}
      {failed && !dialog && <SubscriptionSaveError />}
      {dialog === "payment" ? (
        <PlusOfferDialog
          offer={{ reason: "renew" }}
          subscription={s}
          onSaved={settings.savePayment}
          onClose={settings.close}
        />
      ) : (
        <SubscriptionSettingsDialog paidUntil={s.paidUntil} {...settings} />
      )}
      <PaymentHistory
        userId={userId}
        onPay={pastDue ? () => open("payment") : undefined}
      />
    </>
  );
}
