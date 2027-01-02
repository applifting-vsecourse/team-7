import { CreditCard, ShieldCheck } from "@gravity-ui/icons";
import { Alert, Button, Form, Tabs } from "@heroui/react";
import { useTranslation } from "react-i18next";

import {
  usePaymentForm,
  type PaymentFormProps,
} from "@/features/subscription/hooks/usePaymentForm";

import { CardFields } from "./CardFields";
import { PaymentConsent } from "./PaymentConsent";
import { PaymentInput } from "./PaymentInput";
import { PaymentVerification } from "./PaymentVerification";
import { SubscriptionSaveError } from "./SubscriptionSaveError";

export function PaymentForm(props: PaymentFormProps) {
  const { t } = useTranslation();
  const { pending, failed, order } = props;
  const {
    control,
    alert,
    card,
    declined,
    verifying,
    cancelVerification,
    submit,
    alternative,
    selectMethod,
  } = usePaymentForm(props);
  return (
    <Form
      autoComplete="off"
      validationBehavior="aria"
      className="flex min-w-0 flex-col gap-5 rounded-3xl bg-surface px-4 py-6 lg:p-8"
      onSubmit={submit}
    >
      <h2 className="text-xl font-semibold tracking-tight">
        {t(($) => $.gateway.method)}
      </h2>
      <Tabs
        selectedKey={card ? "card" : "bank"}
        isDisabled={pending}
        onSelectionChange={selectMethod}
      >
        <Tabs.ListContainer>
          <Tabs.List className="w-full" aria-label={t(($) => $.gateway.method)}>
            <Tabs.Tab className="flex-1" id="card">
              {t(($) => $.gateway.card)}
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab className="flex-1" id="bank">
              {t(($) => $.gateway.bank)}
              <Tabs.Indicator />
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>
        <Tabs.Panel id="card" className="flex flex-col gap-5 pt-4">
          {declined && !verifying && (
            <div ref={alert} tabIndex={-1} role="alert">
              <Alert status="danger" className="bg-danger-soft">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>
                    {t(($) => $.limits.paymentDeclined)}
                  </Alert.Title>
                  <Alert.Description>
                    {t(($) => $.limits.paymentDeclinedDescription)}
                  </Alert.Description>
                </Alert.Content>
              </Alert>
            </div>
          )}
          <CardFields
            control={control}
            pending={pending}
            onWallet={(method) => void alternative(method)}
          />
        </Tabs.Panel>
        <Tabs.Panel id="bank" className="pt-4">
          {t(($) => $.gateway.bankInfo)}
        </Tabs.Panel>
      </Tabs>
      {failed && !declined && !verifying && (
        <div role="alert" ref={alert} tabIndex={-1}>
          <SubscriptionSaveError />
        </div>
      )}
      <PaymentInput
        control={control}
        name="email"
        label={t(($) => $.gateway.email)}
      />
      <PaymentConsent control={control} order={order} />
      <Button
        type="submit"
        fullWidth
        isDisabled={pending || verifying}
        isPending={pending}
      >
        {t(($) => $.gateway.pay, { price: order.price })}
      </Button>
      {card && (
        <>
          <p className="flex items-center gap-2 text-sm text-muted">
            <ShieldCheck aria-hidden="true" />
            {t(($) => $.gateway.secureInfo)}
          </p>
          <p className="flex items-center gap-2 text-sm text-muted">
            <CreditCard aria-hidden="true" />
            {t(($) => $.gateway.cards)}
          </p>
        </>
      )}
      {verifying && (
        <PaymentVerification
          price={order.price}
          onCancel={cancelVerification}
        />
      )}
    </Form>
  );
}
