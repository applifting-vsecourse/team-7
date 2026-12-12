import type { ScheduledEvent } from "@/entities/event/api/eventsQueryOptions";
export type EventProps = {
  scheduledEvent?: ScheduledEvent;
  historyOnly?: boolean;
  /** Figma Event `Type`: a lesson with a trainer has no discipline or exercise. */
  kind?: "exercise" | "lesson";
  dogName: string;
  discipline?: string;
  exercise?: string;
  /** Local wall-clock time in HH:mm format. */
  time: string;
  /** Optional ISO date (YYYY-MM-DD), shown for events from earlier days. */
  date?: string;
  durationMinutes: number;
  state?: "upcoming" | "completed" | "unfinished";
  className?: string;
  headingLevel?: "h3" | "h4";
  /** Lets an unfinished training be dragged to another calendar day. */
  isDraggable?: boolean;
};
