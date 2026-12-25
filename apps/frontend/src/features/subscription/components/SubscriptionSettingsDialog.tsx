import { CircleXmark } from "@gravity-ui/icons";
import { Button, Modal } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { useSubscriptionSettings } from "@/features/subscription/hooks/useSubscriptionSettings";
import { subscriptionDate } from "@/features/subscription/lib/subscriptionSettings";

import { CancelReasonFields } from "./CancelReasonFields";
import { SubscriptionPaymentFields } from "./SubscriptionPaymentFields";
import { SubscriptionSaveError } from "./SubscriptionSaveError";

type Props = Omit<
  ReturnType<typeof useSubscriptionSettings>,
  "query" | "act" | "open"
> & { paidUntil: string | null };

export function SubscriptionSettingsDialog({ paidUntil, ...settings }: Props) {
  const { t, i18n } = useTranslation();
  const { dialog, pending, failed, close, submit } = settings;
  return (
    <Modal.Backdrop
      isOpen={dialog !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) close();
      }}
      isDismissable={!pending}
    >
      <Modal.Container scroll="outside">
        <Modal.Dialog className="bg-background sm:max-w-2xl">
          <Modal.CloseTrigger
            isDisabled={pending}
            aria-label={t(($) => $.subscription.close)}
          />
          <Modal.Header>
            {dialog === "cancel" && (
              <Modal.Icon className="bg-default">
                <CircleXmark
                  className="size-4 text-danger"
                  aria-hidden="true"
                />
              </Modal.Icon>
            )}
            <Modal.Heading
              className={
                dialog === "cancel"
                  ? undefined
                  : "text-2xl font-semibold tracking-tight"
              }
            >
              {dialog === "cancel"
                ? t(($) => $.subscription.cancelTitle)
                : dialog === "card"
                  ? t(($) => $.subscription.changeCard)
                  : t(($) => $.subscription.pay)}
            </Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-4">
            {dialog === "cancel" ? (
              <>
                <p>
                  {t(($) => $.subscription.cancelIntro, {
                    date: subscriptionDate(paidUntil, i18n.language),
                  })}
                </p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>{t(($) => $.subscription.cancelDogs)}</li>
                  <li>{t(($) => $.subscription.cancelGoals)}</li>
                  <li>{t(($) => $.subscription.cancelVideos)}</li>
                </ul>
                <p>{t(($) => $.subscription.nothingDeleted)}</p>
                <CancelReasonFields
                  value={settings.cancellation}
                  onChange={settings.setCancellation}
                  isDisabled={pending}
                />
              </>
            ) : (
              <SubscriptionPaymentFields {...settings} />
            )}
            {failed && <SubscriptionSaveError />}
          </Modal.Body>
          <Modal.Footer className="flex-wrap">
            <Button
              variant="secondary"
              className="flex-auto sm:flex-none"
              isDisabled={pending}
              onPress={close}
            >
              {dialog === "cancel"
                ? t(($) => $.subscription.keepPlus)
                : t(($) => $.subscription.back)}
            </Button>
            <Button
              variant={dialog === "cancel" ? "danger" : "primary"}
              className="flex-auto sm:flex-none"
              isPending={pending}
              isDisabled={pending}
              onPress={submit}
            >
              {dialog === "cancel"
                ? t(($) => $.subscription.cancel)
                : t(($) => $.subscription.confirmMock)}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
