import { useTranslation } from "react-i18next";

import { DeleteDialog } from "@/components/DeleteDialog";
import type { useDiscardGuard } from "@/hooks/useDiscardGuard";

export function DiscardChangesDialog({
  isOpen,
  onOpenChange,
  onConfirm,
}: ReturnType<typeof useDiscardGuard>["discard"]) {
  const { t } = useTranslation();
  return (
    <DeleteDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={t(($) => $.disciplines.discardDialog.title)}
      body={t(($) => $.disciplines.discardDialog.body)}
      affectedDogCount={0}
      confirmLabel={t(($) => $.disciplines.discardDialog.confirm)}
      cancelLabel={t(($) => $.disciplines.discardDialog.keepEditing)}
      isPending={false}
      isError={false}
      onConfirm={onConfirm}
    />
  );
}
