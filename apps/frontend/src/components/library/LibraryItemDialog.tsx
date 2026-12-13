import { Modal } from "@heroui/react";

import { DiscardChangesDialog } from "@/components/DiscardChangesDialog";
import { useDiscardGuard } from "@/hooks/useDiscardGuard";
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
  const guard = useDiscardGuard(() => onOpenChange(false));

  return (
    <Modal.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (isPending) return;
        if (open) onOpenChange(true);
        else guard.requestClose();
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
              onCancel={guard.requestClose}
              onDirtyChange={guard.setIsDirty}
            />
          ) : null}
          <DiscardChangesDialog {...guard.discard} />
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

export type { LibraryItemLabels } from "./LibraryItemForm";
