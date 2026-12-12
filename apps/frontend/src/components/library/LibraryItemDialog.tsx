import { useState } from "react";
import { Modal } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { DeleteDialog } from "@/components/DeleteDialog";
import { cn } from "@/lib/utils";

import {
  type LibraryItemDialogProps,
  LibraryItemForm,
} from "./LibraryItemForm";

/**
 * Create/edit dialog shared by disciplines, goals and exercises. Closing it
 * with unsaved input (Escape, backdrop, close button, Cancel) asks first, so
 * a stray Escape in a long step list doesn't throw the draft away.
 */
export function LibraryItemDialog({
  isOpen,
  onOpenChange,
  title,
  isPending,
  ...formProps
}: LibraryItemDialogProps) {
  const { t } = useTranslation();
  const [isDirty, setIsDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const requestClose = () => {
    if (isDirty) setConfirmDiscard(true);
    else onOpenChange(false);
  };

  return (
    <Modal.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (isPending) return;
        if (open) onOpenChange(true);
        else requestClose();
      }}
      isDismissable={!isPending}
      isKeyboardDismissDisabled={isPending}
    >
      <Modal.Container
        scroll="outside"
        size={formProps.withSteps ? "lg" : undefined}
      >
        <Modal.Dialog
          className={cn("bg-background", formProps.withSteps && "sm:max-w-160")}
        >
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading className="text-2xl font-semibold tracking-tight">
              {title}
            </Modal.Heading>
          </Modal.Header>
          {isOpen ? (
            <LibraryItemForm
              {...formProps}
              isPending={isPending}
              onCancel={requestClose}
              onDirtyChange={setIsDirty}
            />
          ) : null}
          <DeleteDialog
            isOpen={confirmDiscard}
            onOpenChange={setConfirmDiscard}
            title={t(($) => $.disciplines.discardDialog.title)}
            body={t(($) => $.disciplines.discardDialog.body)}
            affectedDogCount={0}
            confirmLabel={t(($) => $.disciplines.discardDialog.confirm)}
            cancelLabel={t(($) => $.disciplines.discardDialog.keepEditing)}
            isPending={false}
            isError={false}
            onConfirm={() => {
              setConfirmDiscard(false);
              onOpenChange(false);
            }}
          />
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

export type { LibraryItemLabels } from "./LibraryItemForm";
