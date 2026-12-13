import { AlertDialog, Button } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { pluralForm } from "@/lib/plural";

type DeleteDialogProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body: string;
  // Dogs whose picks disappear with the item; 0 hides the sentence.
  affectedDogCount: number;
  // Defaults to "Smazat".
  confirmLabel?: string;
  // Defaults to "Zrušit".
  cancelLabel?: string;
  // The "can't be undone" sentence; on by default for destructive actions.
  showIrreversible?: boolean;
  isPending: boolean;
  isError: boolean;
  // Replaces the generic "try again" error, e.g. for a refusal with a reason.
  errorMessage?: string;
  onConfirm: () => void;
  isDestructive?: boolean;
};

export function DeleteDialog({
  isOpen,
  onOpenChange,
  title,
  body,
  affectedDogCount,
  confirmLabel,
  cancelLabel,
  isPending,
  isError,
  errorMessage,
  onConfirm,
  isDestructive = true,
  showIrreversible = isDestructive,
}: DeleteDialogProps) {
  const { t } = useTranslation();

  return (
    <AlertDialog.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (isPending) return;
        onOpenChange(open);
      }}
      isDismissable={!isPending}
      isKeyboardDismissDisabled={isPending}
    >
      <AlertDialog.Container>
        <AlertDialog.Dialog className="sm:max-w-100">
          <AlertDialog.Header>
            <AlertDialog.Icon status={isDestructive ? "danger" : "warning"} />
            <AlertDialog.Heading>{title}</AlertDialog.Heading>
          </AlertDialog.Header>
          <AlertDialog.Body className="flex flex-col gap-2">
            <p>
              {body}{" "}
              {affectedDogCount > 0
                ? t(
                    ($) =>
                      $.disciplines.deleteDialog.affectedDogs[
                        pluralForm(affectedDogCount)
                      ],
                    { count: affectedDogCount },
                  )
                : null}{" "}
              {showIrreversible
                ? t(($) => $.disciplines.deleteDialog.irreversible)
                : null}
            </p>
            {isError ? (
              <p role="alert" className="text-sm text-danger">
                {errorMessage ?? t(($) => $.disciplines.deleteDialog.error)}
              </p>
            ) : null}
          </AlertDialog.Body>
          <AlertDialog.Footer className="flex-wrap">
            <Button
              variant="secondary"
              isDisabled={isPending}
              onPress={() => onOpenChange(false)}
              className="flex-auto sm:flex-none"
            >
              {cancelLabel ?? t(($) => $.disciplines.cancel)}
            </Button>
            <Button
              variant={isDestructive ? "danger" : "primary"}
              isPending={isPending}
              isDisabled={isPending}
              onPress={onConfirm}
              className="flex-auto sm:flex-none"
            >
              {confirmLabel ?? t(($) => $.disciplines.deleteDialog.confirm)}
            </Button>
          </AlertDialog.Footer>
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>
  );
}
