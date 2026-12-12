import type { ReactNode } from "react";
import type { ScheduledEvent } from "./api/eventsQueryOptions";
export type ExerciseProgressProps = {
  events: ScheduledEvent[];
  today: Date;
  dogName: string;
  disciplineName: string;
  exerciseName: string;
  emptyDescription: string;
  emptyAction?: ReactNode;
  // How to measure an exercise; only the handler can act on it.
  successHint?: string;
};
