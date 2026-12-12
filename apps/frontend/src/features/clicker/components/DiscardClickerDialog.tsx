import { Xmark } from "@gravity-ui/icons";
import { Button, Modal } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { Measurement } from "@/entities/clicker/atoms/clickerAtom";

type Props = {
  result: Measurement;
  onOpenChange: (open: boolean) => void;
  onDiscard: () => void;
};

export function DiscardClickerDialog({
  result,
  onOpenChange,
  onDiscard,
}: Props) {
  const { t } = useTranslation();
  return (
    <Modal.Backdrop isOpen onOpenChange={onOpenChange}>
      <Modal.Container size="lg" scroll="outside">
        <Modal.Dialog className="bg-background">
          <Modal.CloseTrigger aria-label={t(($) => $.training.cancel)} />
          <Modal.Header>
            <Modal.Icon>
              <Xmark className="size-4 text-danger" aria-hidden="true" />
            </Modal.Icon>
            <Modal.Heading>{t(($) => $.clicker.discardTitle)}</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <p>
              {t(($) => $.clicker.discardDescription, {
                successful: result.successfulAttempts,
                total: result.totalAttempts,
              })}
            </p>
          </Modal.Body>
          <Modal.Footer className="flex-wrap">
            <Button
              variant="secondary"
              className="flex-auto sm:flex-none"
              onPress={() => onOpenChange(false)}
            >
              {t(($) => $.clicker.continue)}
            </Button>
            <Button
              variant="danger"
              className="flex-auto sm:flex-none"
              onPress={onDiscard}
            >
              {t(($) => $.clicker.discard)}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
