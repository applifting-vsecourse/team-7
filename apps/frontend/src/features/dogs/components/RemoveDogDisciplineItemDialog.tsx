import { useTranslation } from "react-i18next";

import { DeleteDialog } from "@/features/disciplines/components/DeleteDialog";

type Props = {
  type: "discipline" | "goal";
  isPending: boolean;
  isError: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
};

export function RemoveDogDisciplineItemDialog({
  type,
  isPending,
  isError,
  onClose,
  onConfirm,
}: Props) {
  const { t } = useTranslation();
  return (
    <DeleteDialog
      isOpen
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={
        type === "discipline"
          ? t(($) => $.dogProfile.removeDiscipline)
          : t(($) => $.dogProfile.removeGoal)
      }
      body={t(($) => $.dogProfile.removeAssignmentDescription)}
      affectedDogCount={0}
      isPending={isPending}
      isError={isError}
      confirmLabel={t(($) => $.dogProfile.remove)}
      onConfirm={onConfirm}
    />
  );
}
