import { ExerciseSteps } from "@/components/ExerciseSteps";

import type { ScheduledEvent } from "@/features/events/api/eventsQueryOptions";
import { useEventExerciseChecklist } from "@/features/events/hooks/useEventExerciseChecklist";

import { ExerciseProcedure } from "./ExerciseProcedure";

type Props = { event: ScheduledEvent; busy: boolean; canEdit: boolean };

export function ScheduledExerciseInstructions({ event, busy, canEdit }: Props) {
  const checklist = useEventExerciseChecklist(event, canEdit);
  if (!event.exercise) return null;
  return (
    <>
      {event.exercise.procedure?.trim() && (
        <ExerciseProcedure text={event.exercise.procedure} />
      )}
      <ExerciseSteps
        steps={event.exercise.steps}
        isDisabled={busy}
        {...checklist}
      />
    </>
  );
}
