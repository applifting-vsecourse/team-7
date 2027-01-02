import { useEffect, useState } from "react";
import { ArrowLeft, Clock, Lock } from "@gravity-ui/icons";
import { Button, Chip, Modal } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { DiscardChangesDialog } from "@/components/DiscardChangesDialog";
import { Logo } from "@/components/Logo";
import type {
  PaymentMethod,
  Subscription,
} from "@/entities/subscription/api/subscriptionQueryOptions";
import { useDiscardGuard } from "@/hooks/useDiscardGuard";

import { paymentOrder } from "@/features/subscription/lib/payment";

import { PaymentForm } from "./PaymentForm";
import { PaymentSummary } from "./PaymentSummary";

type Props = {
  subscription: Subscription;
  period: Subscription["billingPeriod"];
  pending: boolean;
  failed: boolean;
  onCancel: () => void;
  onPay: (method: PaymentMethod) => void;
};
export function PaymentGateway({
  subscription,
  period,
  pending,
  failed,
  onPay,
  onCancel,
}: Props) {
  const { t } = useTranslation();
  const [order] = useState(() =>
    paymentOrder(subscription, period, new Date()),
  );
  const [seconds, setSeconds] = useState(() =>
    Math.ceil((order.expires - Date.now()) / 1000),
  );
  useEffect(() => {
    const tick = () =>
      setSeconds(Math.max(0, Math.ceil((order.expires - Date.now()) / 1000)));
    const timer = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [order]);
  const { requestClose, discard, setIsDirty } = useDiscardGuard(onCancel);
  const expired = seconds <= 0 && !pending;
  const countdown = t(($) => $.gateway.timer, {
    time: [Math.floor(seconds / 60), seconds % 60]
      .map((n) => String(n).padStart(2, "0"))
      .join(":"),
  });
  const cancel = (
    <Button variant="tertiary" isDisabled={pending} onPress={requestClose}>
      <ArrowLeft aria-hidden="true" />
      {t(($) => $.gateway.cancel)}
    </Button>
  );
  return (
    <Modal.Backdrop
      isOpen
      isDismissable={false}
      isKeyboardDismissDisabled={pending}
      onOpenChange={(open) => {
        if (!open && !pending) (expired ? onCancel : requestClose)();
      }}
    >
      <Modal.Container size="full" scroll="outside">
        <Modal.Dialog
          aria-label={t(($) => $.gateway.secure)}
          className="h-auto min-h-dvh bg-background p-0"
        >
          <header className="flex items-center gap-3 border-b border-border p-4 text-sm lg:px-8">
            <span className="hidden lg:flex">
              <Logo size="lg" />
            </span>
            <span className="flex lg:hidden">
              <Logo size="lg" iconOnly />
            </span>
            <span className="flex items-center gap-1.5 text-muted">
              <Lock aria-hidden="true" />
              <span className="lg:hidden">
                {t(($) => $.gateway.secureShort)}
              </span>
              <span className="hidden lg:inline">
                {t(($) => $.gateway.secure)}
              </span>
            </span>
            <Chip className="ml-auto" size="sm" color="warning" variant="soft">
              <Chip.Label>{t(($) => $.gateway.test)}</Chip.Label>
            </Chip>
            {!expired && (
              <span className="hidden items-center gap-1.5 text-muted tabular-nums lg:flex">
                <Clock aria-hidden="true" />
                {countdown}
              </span>
            )}
          </header>
          <div className="mx-auto grid w-full max-w-settings items-start gap-4 px-4 py-4 lg:max-w-gateway lg:grid-cols-[5fr_7fr] lg:gap-12 lg:px-0 lg:py-12">
            <div className="flex flex-col items-start gap-4 [&>section]:w-full">
              <PaymentSummary order={order} />
              {!expired && <div className="hidden lg:block">{cancel}</div>}
            </div>
            {expired ? (
              <div
                role="alert"
                className="flex flex-col items-center gap-4 rounded-3xl bg-surface px-6 py-12 text-center"
              >
                <span className="rounded-full bg-accent-soft p-3 text-accent">
                  <Clock className="size-6" aria-hidden="true" />
                </span>
                <h2 className="text-xl font-semibold tracking-tight">
                  {t(($) => $.gateway.expired)}
                </h2>
                <p className="text-muted">{t(($) => $.gateway.timeout)}</p>
                <Button onPress={onCancel}>
                  <ArrowLeft aria-hidden="true" />
                  {t(($) => $.gateway.back)}
                </Button>
              </div>
            ) : (
              <PaymentForm {...{ order, pending, failed, onPay, setIsDirty }} />
            )}
            {!expired && (
              <footer className="flex flex-col items-center gap-4 text-center text-sm text-muted lg:hidden">
                {cancel}
                <p className="tabular-nums">
                  {countdown} · {t(($) => $.gateway.order)} {order.id}
                </p>
              </footer>
            )}
          </div>
          {!expired && <DiscardChangesDialog {...discard} />}
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
