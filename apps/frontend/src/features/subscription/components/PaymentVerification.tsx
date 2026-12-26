import { Button, Modal, Spinner } from "@heroui/react";
import { useTranslation } from "react-i18next";

export function PaymentVerification({
  price,
  onCancel,
}: {
  price: number;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Modal.Backdrop
      isOpen
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <Modal.Container scroll="outside">
        <Modal.Dialog className="max-w-lg bg-background">
          <Modal.CloseTrigger aria-label={t(($) => $.subscription.close)} />
          <Modal.Header>
            <Modal.Heading className="text-2xl font-semibold tracking-tight">
              {t(($) => $.gateway.verify)}
            </Modal.Heading>
          </Modal.Header>
          <Modal.Body
            className="flex flex-col items-center gap-3 text-center"
            role="status"
          >
            <Spinner size="lg" />
            <p className="font-medium">{t(($) => $.gateway.confirm)}</p>
            <p className="text-sm leading-6 text-muted">
              {t(($) => $.gateway.verificationDetail, { price })}
            </p>
          </Modal.Body>
          <Modal.Footer className="flex-wrap">
            <Button
              className="flex-auto sm:flex-none"
              variant="secondary"
              onPress={onCancel}
            >
              {t(($) => $.gateway.cancelPayment)}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
