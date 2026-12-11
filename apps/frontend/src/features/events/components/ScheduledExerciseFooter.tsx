import { Button, Modal } from "@heroui/react";
import { useTranslation } from "react-i18next";

type Props = {
  lesson: boolean;
  completed: boolean;
  mode: "result" | "schedule";
  busy: boolean;
  pending: boolean;
  rating: number;
  repeatCount?: number;
  onBack: () => void;
};

export function ScheduledExerciseFooter({
  lesson,
  completed,
  mode,
  busy,
  pending,
  rating,
  repeatCount,
  onBack,
}: Props) {
  const { t } = useTranslation();
  return (
    <Modal.Footer className="flex-wrap">
      {lesson && completed && mode === "result" ? (
        // Figma L9: a completed lesson has nothing left to save.
        <Button
          type="button"
          variant="secondary"
          className="flex-auto sm:flex-none"
          onPress={onBack}
        >
          {t(($) => $.training.close)}
        </Button>
      ) : (
        <>
          <Button
            type="button"
            variant="secondary"
            className="flex-auto sm:flex-none"
            isDisabled={busy}
            onPress={onBack}
          >
            {mode === "result"
              ? t(($) => $.training.cancel)
              : t(($) => $.training.back)}
          </Button>
          <Button
            type="submit"
            className="flex-auto sm:flex-none"
            isPending={pending}
            isDisabled={busy || (mode === "result" && !lesson && !rating)}
          >
            {mode === "schedule"
              ? repeatCount !== undefined
                ? t(($) => $.recurrence.save, {
                    count: repeatCount,
                  })
                : t(($) => $.recurrence.saveSingle)
              : completed
                ? t(($) => $.training.save)
                : t(($) => $.training.complete)}
          </Button>
        </>
      )}
    </Modal.Footer>
  );
}
