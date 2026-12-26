import { Alert, Description, Label, Radio, RadioGroup } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { useSubscriptionSettings } from "@/features/subscription/hooks/useSubscriptionSettings";

type Props = Pick<
  ReturnType<typeof useSubscriptionSettings>,
  "outcome" | "pending" | "changeOutcome"
>;
export function SubscriptionPaymentFields({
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
      <p>{t(($) => $.subscription.mockCardChange)}</p>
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
