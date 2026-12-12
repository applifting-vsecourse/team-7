import { Button, Modal } from "@heroui/react";
import { useTranslation } from "react-i18next";

import {
  useAssignDisciplineDialog,
  type AssignDisciplineDialogProps,
} from "@/features/dogs/hooks/useAssignDisciplineDialog";

import { AssignDisciplineGoalStep } from "./AssignDisciplineGoalStep";
import { AssignDisciplinePickStep } from "./AssignDisciplinePickStep";

export function AssignDisciplineDialog(props: AssignDisciplineDialogProps) {
  const { dog, onClose, onCustom } = props;
  const { t } = useTranslation();
  const dialog = useAssignDisciplineDialog(props);
  const {
    step,
    isBusy,
    disciplineId,
    selection,
    detail,
    isSaving,
    isSaveError,
    exerciseCount,
  } = dialog;
  return (
    <Modal.Backdrop
      isOpen
      onOpenChange={(open) => {
        if (!open && !isBusy) onClose();
      }}
      isDismissable={!isBusy}
      isKeyboardDismissDisabled={isBusy}
    >
      <Modal.Container size="lg" scroll="outside">
        <Modal.Dialog className="sm:max-w-160">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>
              {t(($) => $.dogProfile.assignDiscipline)}
            </Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium text-muted">
                {step === 1
                  ? t(($) => $.dogProfile.stepOne)
                  : t(($) => $.dogProfile.stepTwo)}
              </p>
              <div className="flex gap-1" aria-hidden="true">
                <span className="h-1 flex-1 rounded-full bg-accent" />
                <span
                  className={`h-1 flex-1 rounded-full ${step === 2 ? "bg-accent" : "bg-default"}`}
                />
              </div>
            </div>
            <p className="text-sm leading-6">
              {step === 2
                ? t(($) => $.dogProfile.chooseGoals, { name: dog.name })
                : onCustom
                  ? t(($) => $.onboarding.disciplineDialog.intro)
                  : t(($) => $.dogProfile.chooseDiscipline, { name: dog.name })}
            </p>
            {step === 1 ? (
              <AssignDisciplinePickStep
                {...dialog}
                withCustom={Boolean(onCustom)}
              />
            ) : (
              <AssignDisciplineGoalStep {...dialog} />
            )}
            {isSaveError && (
              <p role="alert" className="text-sm text-danger">
                {t(($) => $.disciplines.saveError)}
              </p>
            )}
          </Modal.Body>
          <Modal.Footer className="flex-wrap">
            <Button
              variant="secondary"
              isDisabled={isBusy}
              className="flex-auto sm:flex-none"
              onPress={dialog.back}
            >
              {step === 1
                ? t(($) => $.dogs.cancel)
                : t(($) => $.dogProfile.previousStep)}
            </Button>
            <Button
              isDisabled={
                step === 1
                  ? !disciplineId || isBusy
                  : selection.length === 0 || !detail.isSuccess || isSaving
              }
              isPending={isBusy}
              className="flex-auto sm:flex-none"
              onPress={dialog.submit}
            >
              {step === 1
                ? t(($) => $.dogProfile.continue)
                : t(($) => $.dogProfile.assignSelection, {
                    goals: selection.length,
                    exercises: exerciseCount,
                  })}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

export { DisciplineRadio } from "./DisciplineRadio";
