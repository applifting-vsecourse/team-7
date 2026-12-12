import type { EventProps } from "./EventProps";
export type CalendarProps = {
  variant: "today" | "tomorrow" | "unfinished";
  events: (EventProps & { id: string })[];
};
