import type { ScheduledEvent } from "@/entities/event/api/eventsQueryOptions";

import type { useScheduledExerciseDialog } from "@/features/events/hooks/useScheduledExerciseDialog";
import { ExerciseVideos } from "@/features/events/videos/components/ExerciseVideos";

import { EventResultNote } from "./EventResultNote";
import { EventResultRating } from "./EventResultRating";
import { ScheduledExerciseClicker } from "./ScheduledExerciseClicker";
import { ScheduledExerciseInstructions } from "./ScheduledExerciseInstructions";

type Props = {
  event: ScheduledEvent;
  dialog: Pick<
    ReturnType<typeof useScheduledExerciseDialog>,
    | "busy"
    | "completed"
    | "overdue"
    | "result"
    | "pending"
    | "setVideosBusy"
    | "startClicker"
  >;
  focusCloseButton: () => void;
};

export function ScheduledExerciseResultFields({
  event,
  dialog,
  focusCloseButton,
}: Props) {
  const { busy, completed, overdue, result } = dialog;
  if (!event.exercise) return null;
  return (
    <>
      <ScheduledExerciseInstructions
        event={event}
        busy={busy}
        canEdit={!completed && !overdue}
      />
      {(!completed || result.measurement) && (
        <ScheduledExerciseClicker
          busy={busy}
          completed={completed}
          measurement={result.measurement}
          activeClicker={result.activeClicker}
          clickerBlocked={result.clickerBlocked}
          startClicker={dialog.startClicker}
          removeMeasurement={() => {
            // Move focus before removing the focused delete control.
            focusCloseButton();
            result.removeMeasurement();
          }}
        />
      )}
      <EventResultRating
        fillFrom={result.fillFrom}
        control={result.form.control}
        busy={busy}
      />
      {/* The Plus offer opens over this dialog, so the draft stays. */}
      <ExerciseVideos
        dogId={event.dogId}
        key={event.id}
        sessionId={event.id}
        tileHasVideo={event.hasVideo}
        isDisabled={dialog.pending}
        onBusyChange={dialog.setVideosBusy}
      />
      <EventResultNote control={result.form.control} busy={busy} />
    </>
  );
}
