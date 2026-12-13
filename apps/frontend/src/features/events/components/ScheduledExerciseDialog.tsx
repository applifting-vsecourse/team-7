import { useRef } from "react";
import { Form, Modal, useMediaQuery } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { transitionName } from "@/lib/utils";

import {
  useScheduledExerciseDialog,
  type ScheduledExerciseDialogProps,
} from "@/features/events/hooks/useScheduledExerciseDialog";

import { EventRescheduleFields } from "./EventRescheduleFields";
import { EventScopeDialog } from "./EventScopeDialog";
import { ScheduledExerciseFooter } from "./ScheduledExerciseFooter";
import { ScheduledExerciseHeader } from "./ScheduledExerciseHeader";
import { ScheduledExerciseResultFields } from "./ScheduledExerciseResultFields";
import { TrainingMeta } from "./TrainingMeta";

export function ScheduledExerciseDialog(props: ScheduledExerciseDialogProps) {
  const { event } = props;
  const { t } = useTranslation();
  const isMobile = useMediaQuery("(max-width: 767px)");
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialog = useScheduledExerciseDialog(props);
  const { mode, busy, lesson, completed, overdue, reschedule, result } = dialog;
  if (dialog.scopeDialog) {
    return (
      <EventScopeDialog
        event={event}
        kind={dialog.scopeDialog}
        scope={dialog.scope}
        time={reschedule.row.time}
        onScopeChange={dialog.setScope}
        busy={busy}
        error={dialog.error}
        onBack={dialog.backFromScope}
        onClose={dialog.close}
        onConfirm={dialog.confirmScope}
      />
    );
  }
  return (
    <Modal.Backdrop
      isOpen
      isDismissable={!busy}
      isKeyboardDismissDisabled={busy}
      onOpenChange={(open) => {
        if (!open && !busy) dialog.close();
      }}
    >
      <Modal.Container
        size="lg"
        scroll={isMobile ? "outside" : "inside"}
        className="grow-from-trigger"
      >
        {/* Shares the tile's name, so the tile grows into this dialog. */}
        <Modal.Dialog
          className="bg-background sm:max-w-160"
          style={transitionName("event", event.id)}
        >
          <Modal.CloseTrigger
            ref={closeButtonRef}
            isDisabled={busy}
            aria-label={t(($) => $.training.cancel)}
          />
          <ScheduledExerciseHeader
            {...{ event, mode, completed, overdue, busy }}
            onAction={dialog.onMenuAction}
          />
          <Form validationBehavior="aria" onSubmit={dialog.submit}>
            <Modal.Body className="flex flex-col gap-8">
              <TrainingMeta
                event={event}
                showName={mode === "schedule"}
                showSchedule={mode !== "schedule"}
              />
              {mode === "schedule" ? (
                <EventRescheduleFields
                  {...reschedule}
                  event={event}
                  today={dialog.today}
                  busy={busy}
                />
              ) : (
                <ScheduledExerciseResultFields
                  event={event}
                  dialog={dialog}
                  focusCloseButton={() => closeButtonRef.current?.focus()}
                />
              )}
              {dialog.error && (
                <p role="alert" className="text-sm text-danger-soft-foreground">
                  {dialog.duplicateTime
                    ? t(($) => $.training.duplicateTime)
                    : dialog.completedMove
                      ? t(($) => $.training.completedMove)
                      : t(($) => $.training.error)}
                </p>
              )}
            </Modal.Body>
            <ScheduledExerciseFooter
              {...{ lesson, completed, mode, busy }}
              pending={dialog.pending}
              rating={result.rating}
              repeatCount={
                reschedule.ruleChanged && reschedule.row.repeat
                  ? reschedule.occurrences.length
                  : undefined
              }
              onBack={dialog.back}
            />
          </Form>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
