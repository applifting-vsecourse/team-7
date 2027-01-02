import { useState, type FormEvent } from "react";
import { isBefore, parseISO, startOfDay } from "date-fns";

import type { Measurement } from "@/entities/clicker/atoms/clickerAtom";
import type { ScheduledEvent } from "@/entities/event/api/eventsQueryOptions";

import type { EventScope } from "@/features/events/api/eventMutations";
import {
  eventResultPayload,
  eventSchedulePayload,
  scheduleTimingChanged,
} from "@/features/events/lib/scheduledEvent";

import { useEventRescheduleForm } from "./useEventRescheduleForm";
import { isCompletedMoveError, isDuplicateTimeError } from "./useMoveEvent";
import { useScheduledEventActions } from "./useScheduledEventActions";
import { useScheduledExerciseResult } from "./useScheduledExerciseResult";

export type ScheduledExerciseDialogProps = {
  event: ScheduledEvent;
  onClose: () => void;
  initialMeasurement?: Measurement;
  onSaved?: () => void;
  onStartClicker?: () => void;
};

export function useScheduledExerciseDialog({
  event,
  onClose,
  initialMeasurement,
  onSaved,
  onStartClicker,
}: ScheduledExerciseDialogProps) {
  const [today] = useState(() => new Date());
  const [mode, setMode] = useState<"result" | "schedule">("result");
  const [scopeDialog, setScopeDialog] = useState<"delete" | "schedule" | null>(
    null,
  );
  const [scope, setScope] = useState<EventScope>("single");
  const [videosBusy, setVideosBusy] = useState(false);
  const result = useScheduledExerciseResult(event, initialMeasurement);
  const actions = useScheduledEventActions(event.id, (action) => {
    // A deleted training may come back with Undo; its draft's base decides then.
    if (action === "saveResult" || action === "reopen") result.discardDraft();
    // Moving a training leaves its result, e.g. the clicker's attempts, unsaved.
    if (action !== "reschedule") onSaved?.();
    onClose();
  });
  const reschedule = useEventRescheduleForm(event);
  const { schedule, ruleChanged } = reschedule;
  const busy = actions.isPending || videosBusy;
  const lesson = event.kind === "lesson";
  const completed = Boolean(event.completedAt);
  const overdue = isBefore(parseISO(event.startsAt), startOfDay(today));
  const close = () => {
    result.syncClickerReview();
    onClose();
  };
  const saveSchedule = (selectedScope: EventScope) => {
    const row = schedule.getValues().exercises[0]!;
    actions.reschedule.mutate(
      eventSchedulePayload(event, row, selectedScope, ruleChanged),
    );
  };
  const openScope = (kind: "delete" | "schedule") => {
    setScope("single");
    setScopeDialog(kind);
  };
  const onMenuAction = (key: string | number) => {
    actions.reset();
    if (key === "schedule") setMode("schedule");
    if (key === "delete") {
      if (event.seriesId) openScope("delete");
      else actions.remove.mutate(undefined);
    }
    if (key === "reopen") actions.reopen.mutate();
  };
  const back = () => {
    if (mode === "result") close();
    else {
      actions.reset();
      setMode("result");
    }
  };
  const submit = (formEvent: FormEvent<HTMLFormElement>) => {
    if (busy) {
      formEvent.preventDefault();
      return;
    }
    if (mode === "schedule") {
      void schedule.handleSubmit(({ exercises: [row] }) => {
        if (event.seriesId && !ruleChanged) {
          if (scheduleTimingChanged(event, row!)) openScope("schedule");
          else close();
        } else saveSchedule("following");
      })(formEvent);
    } else if (lesson) {
      formEvent.preventDefault();
      if (!completed) {
        actions.reset();
        actions.saveResult.mutate({});
      }
    } else {
      void result.form.handleSubmit((values) => {
        actions.reset();
        actions.saveResult.mutate(
          eventResultPayload(
            values,
            result.measurement,
            event.elapsedSeconds != null || Boolean(initialMeasurement),
          ),
        );
      })(formEvent);
    }
  };
  return {
    today,
    mode,
    scopeDialog,
    scope,
    setScope,
    setVideosBusy,
    result,
    reschedule,
    busy,
    lesson,
    completed,
    overdue,
    close,
    back,
    submit,
    onMenuAction,
    pending: actions.isPending,
    error: actions.isError,
    duplicateTime: isDuplicateTimeError(actions.reschedule.error),
    completedMove: isCompletedMoveError(actions.reschedule.error),
    startClicker: () => result.startClicker(onStartClicker ?? onClose),
    backFromScope: () => {
      actions.reset();
      setScopeDialog(null);
    },
    confirmScope: () => {
      if (scopeDialog === "delete") actions.remove.mutate(scope);
      else saveSchedule(scope);
    },
  };
}
