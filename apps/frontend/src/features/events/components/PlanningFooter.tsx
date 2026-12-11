import { Button, Modal } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { useScheduleExerciseDialog } from "@/features/events/hooks/useScheduleExerciseDialog";

type Props = Pick<
  ReturnType<typeof useScheduleExerciseDialog>,
  | "step"
  | "lastStep"
  | "lesson"
  | "repeatingLesson"
  | "occurrenceCount"
  | "isPending"
  | "back"
>;

export function PlanningFooter({
  step,
  lastStep,
  lesson,
  repeatingLesson,
  occurrenceCount,
  isPending,
  back,
}: Props) {
  const { t } = useTranslation();
  return (
    <Modal.Footer className="flex-wrap">
      <Button
        type="button"
        variant="secondary"
        isDisabled={isPending}
        className="flex-auto sm:flex-none"
        onPress={back}
      >
        {step === 1 ? t(($) => $.planning.cancel) : t(($) => $.planning.back)}
      </Button>
      <Button
        type="submit"
        isPending={isPending}
        isDisabled={isPending}
        className="flex-auto sm:flex-none"
      >
        {step !== lastStep
          ? t(($) => $.planning.next)
          : lesson && !repeatingLesson
            ? t(($) => $.planning.scheduleLesson)
            : t(($) => $.planning.schedule, { count: occurrenceCount })}
      </Button>
    </Modal.Footer>
  );
}
