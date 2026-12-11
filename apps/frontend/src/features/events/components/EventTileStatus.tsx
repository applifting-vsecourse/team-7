import {
  CircleCheck,
  CircleExclamation,
  CirclePause,
  Stopwatch,
} from "@gravity-ui/icons";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

import type { ScheduledEvent } from "@/features/events/api/eventsQueryOptions";

type Props = {
  state: "upcoming" | "completed" | "unfinished";
  justCompleted: boolean;
  scheduledEvent?: ScheduledEvent;
};

export function EventTileStatus({
  state,
  justCompleted,
  scheduledEvent,
}: Props) {
  const { t } = useTranslation();
  const isUpcoming = state === "upcoming";
  const isCompleted = state === "completed";
  const StatusIcon = isCompleted ? CircleCheck : CircleExclamation;
  return (
    <>
      {isUpcoming ? (
        <span className="sr-only">{t(($) => $.events.upcoming)}</span>
      ) : (
        <p
          className={cn(
            "flex items-center gap-1 text-xs leading-5",
            isCompleted
              ? "text-success-soft-foreground"
              : "text-warning-soft-foreground",
          )}
        >
          <StatusIcon
            className={cn(
              "size-3 shrink-0",
              isCompleted ? "text-success" : "text-warning",
              justCompleted && "animate-pop",
            )}
            aria-hidden="true"
          />
          {isCompleted
            ? t(($) => $.events.completed)
            : t(($) => $.events.unfinished)}
        </p>
      )}
      {isUpcoming && scheduledEvent?.paused && (
        // Figma Event "Paused" 605:7067, only on trainings still ahead (S9);
        // history keeps just Completed / Unfinished (S5). A grey line, no
        // new tile colour; the training can still be completed, moved or deleted.
        <p className="flex items-center gap-1 text-xs leading-5 text-muted">
          <CirclePause className="size-3 shrink-0" aria-hidden="true" />
          {t(($) => $.status.paused)}
        </p>
      )}
      {isCompleted && scheduledEvent?.elapsedSeconds != null && (
        <p className="flex items-center gap-1 text-xs leading-5 text-muted">
          <Stopwatch className="size-3 shrink-0" aria-hidden="true" />
          {t(($) => $.clicker.measured)}
        </p>
      )}
    </>
  );
}
