import { Modal } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { DisciplineDetail } from "@/features/disciplines/api/disciplinesQueryOptions";
import { useAssignDiscipline } from "@/features/disciplines/hooks/useLibraryMutations";

import { AssignDogSteps } from "./AssignDogSteps";
type AssignDogDialogProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  discipline: DisciplineDetail;
};

/** Two steps: pick a dog that doesn't train the discipline, then its goals. */
export function AssignDogDialog({
  isOpen,
  onOpenChange,
  discipline,
}: AssignDogDialogProps) {
  const { t } = useTranslation();
  const assign = useAssignDiscipline();

  return (
    <Modal.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (assign.isPending) return;
        assign.reset();
        onOpenChange(open);
      }}
      isDismissable={!assign.isPending}
      isKeyboardDismissDisabled={assign.isPending}
    >
      <Modal.Container scroll="outside">
        <Modal.Dialog className="sm:max-w-160">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>
              {t(($) => $.disciplines.assignDialog.title)}
            </Modal.Heading>
          </Modal.Header>
          {isOpen ? (
            <AssignDogSteps
              discipline={discipline}
              assign={assign}
              onClose={() => onOpenChange(false)}
            />
          ) : null}
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
