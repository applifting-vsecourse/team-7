import { Alert, Description, Label, Radio, RadioGroup } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { planValues } from "@/entities/subscription/plans";

import type { useSubscriptionSettings } from "@/features/subscription/hooks/useSubscriptionSettings";

import { PlanOptions } from "./PlanOptions";

type Props = Pick<
  ReturnType<typeof useSubscriptionSettings>,
  | "dialog"
  | "period"
  | "setPeriod"
  | "declined"
  | "outcome"
  | "pending"
  | "changeOutcome"
>;

export function SubscriptionPaymentFields({
  dialog,
  period,
  setPeriod,
  declined,
  outcome,
  pending,
  changeOutcome,
}: Props) {
  const { t } = useTranslation();
  return (
    <>
      <Alert status="accent">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>{t(($) => $.subscription.mockNotice)}</Alert.Title>
        </Alert.Content>
      </Alert>
      <p>
        {dialog === "card"
          ? t(($) => $.subscription.mockCardChange)
          : period === "monthly"
            ? t(($) => $.subscription.plusMonthly, planValues)
            : t(($) => $.subscription.plus, planValues)}
      </p>
      {dialog === "payment" && (
        <PlanOptions value={period} onChange={setPeriod} isDisabled={pending} />
      )}
      {declined && (
        <Alert status="danger" className="animate-enter bg-danger-soft">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{t(($) => $.limits.paymentDeclined)}</Alert.Title>
            <Alert.Description>
              {t(($) => $.limits.paymentDeclinedDescription)}
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}
      <RadioGroup value={outcome} onChange={changeOutcome} isDisabled={pending}>
        <Label>{t(($) => $.subscription.mockOutcome)}</Label>
        <Radio value="success">
          <Radio.Content>
            <Radio.Control>
              <Radio.Indicator />
            </Radio.Control>
            {t(($) => $.subscription.mockSuccess)}
          </Radio.Content>
          <Description>
            {t(($) => $.subscription.mockSuccessDescription)}
          </Description>
        </Radio>
        <Radio value="failure">
          <Radio.Content>
            <Radio.Control>
              <Radio.Indicator />
            </Radio.Control>
            {t(($) => $.subscription.mockFailure)}
          </Radio.Content>
        </Radio>
      </RadioGroup>
    </>
  );
}
