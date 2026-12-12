import { Form, Modal } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { DogAvatar } from "@/entities/dog/components/DogAvatar";

import {
  useScheduleExerciseDialog,
  type ScheduleExerciseDialogProps,
} from "@/features/events/hooks/useScheduleExerciseDialog";

import { PlanningDogStep } from "./PlanningDogStep";
import { PlanningExerciseStep } from "./PlanningExerciseStep";
import { PlanningFooter } from "./PlanningFooter";
import { PlanningProgress } from "./PlanningProgress";
import { PlanningTimeStep } from "./PlanningTimeStep";

export function ScheduleExerciseDialog(props: ScheduleExerciseDialogProps) {
  const { onClose, initialDisciplineId } = props;
  const { t } = useTranslation();
  const dialog = useScheduleExerciseDialog(props);
  const { step, kind, lesson, dog, isPending } = dialog;
  return (
    <Modal.Backdrop
      isOpen
      onOpenChange={(open) => {
        if (!open && !isPending) onClose();
      }}
      isDismissable={!isPending}
      isKeyboardDismissDisabled={isPending}
    >
      <Modal.Container size="lg" scroll="outside">
        <Modal.Dialog className="bg-background sm:max-w-160">
          <Modal.CloseTrigger
            isDisabled={isPending}
            aria-label={t(($) => $.planning.cancel)}
          />
          <Modal.Header>
            <Modal.Heading className="text-2xl font-semibold tracking-tight">
              {t(($) => $.calendar.scheduleExercise)}
            </Modal.Heading>
          </Modal.Header>
          <Form validationBehavior="aria" onSubmit={dialog.submit}>
            <Modal.Body className="flex flex-col gap-5">
              <PlanningProgress
                step={step}
                kind={kind}
                onKindChange={dialog.changeKind}
              />
              {step === 1 ? (
                <PlanningDogStep {...dialog} />
              ) : (
                <>
                  {dog && (
                    <div className="flex w-fit min-w-48 items-center gap-3 rounded-3xl bg-default px-3 py-1.5">
                      <DogAvatar dog={dog} />
                      <span className="text-sm font-medium">{dog.name}</span>
                    </div>
                  )}
                  {!lesson && step === 2 ? (
                    <PlanningExerciseStep
                      {...dialog}
                      initialDisciplineId={initialDisciplineId}
                    />
                  ) : (
                    <PlanningTimeStep {...dialog} />
                  )}
                </>
              )}
              {dialog.selectionError && (
                <p role="alert" className="text-sm text-danger-soft-foreground">
                  {step === 1
                    ? t(($) => $.planning.chooseDog)
                    : t(($) => $.planning.chooseExercises)}
                </p>
              )}
              {dialog.saveError && (
                <p role="alert" className="text-sm text-danger-soft-foreground">
                  {dialog.duplicateTime
                    ? t(($) => $.training.duplicateTime)
                    : t(($) => $.planning.error)}
                </p>
              )}
            </Modal.Body>
            <PlanningFooter {...dialog} />
          </Form>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
