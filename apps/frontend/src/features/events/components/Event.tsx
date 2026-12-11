import { useId } from "react";
import { GraduationCap } from "@gravity-ui/icons";
import { Button, Separator } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

import type { ScheduledEvent } from "@/features/events/api/eventsQueryOptions";
import { useEventTile } from "@/features/events/hooks/useEventTile";

import { EventTileResult } from "./EventTileResult";
import { EventTileStatus } from "./EventTileStatus";
import { EventTiming } from "./EventTiming";
import { ScheduledExerciseDialog } from "./ScheduledExerciseDialog";
import { TrainingHistoryDialog } from "./TrainingHistoryDialog";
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

const backgrounds = {
  upcoming: "bg-background",
  completed: "bg-event-tile-success",
  unfinished: "bg-event-tile-warning",
};

const accents = {
  upcoming: "bg-surface-tertiary",
  completed: "bg-success",
  unfinished: "bg-warning",
};

export function Event({
  scheduledEvent,
  historyOnly = false,
  kind = "exercise",
  dogName,
  discipline,
  exercise,
  time,
  date,
  durationMinutes,
  state = "upcoming",
  className,
  headingLevel: Heading = "h3",
  isDraggable = false,
}: EventProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const isLesson = kind === "lesson";
  const title = isLesson ? t(($) => $.lesson.title) : (exercise ?? "");
  const { isOpen, tileRef, open, close, justCompleted, dragProps, isDragging } =
    useEventTile({ scheduledEvent, state, isDraggable, historyOnly });
  const isCompleted = state === "completed";
  const result = isCompleted && scheduledEvent && (
    <EventTileResult scheduledEvent={scheduledEvent} />
  );
  return (
    <>
      <article
        ref={tileRef}
        {...dragProps}
        data-event-id={scheduledEvent?.id}
        aria-labelledby={historyOnly ? undefined : titleId}
        aria-label={historyOnly ? title : undefined}
        className={cn(
          "relative flex w-full max-w-full min-w-0 interactive-lift cursor-pointer flex-col overflow-clip rounded-2xl py-2 pr-3 pl-4 text-foreground shadow-card md:self-stretch",
          backgrounds[state],
          justCompleted && "animate-celebrate",
          isDragging && "opacity-50",
          className,
        )}
      >
        {scheduledEvent && (
          <Button
            variant="ghost"
            className="absolute inset-0 z-10 h-full w-full bg-transparent"
            aria-label={t(($) => $.training.open, { name: title })}
            onPress={open}
          />
        )}
        <span
          className={cn(
            "absolute inset-y-0 left-0 w-1 state-colors",
            accents[state],
          )}
          aria-hidden="true"
        />
        {isLesson && (
          // Figma Event Type=Lesson (579:4096): a full-width band in the
          // state colour carries a fixed title instead of the exercise name.
          <>
            <span
              className={cn(
                "absolute inset-x-0 top-0 h-9.5 state-colors",
                accents[state],
              )}
              aria-hidden="true"
            />
            <div className="relative flex items-center gap-1.5 pb-3">
              <GraduationCap className="size-3.5 shrink-0" aria-hidden="true" />
              <Heading
                id={titleId}
                className="min-w-0 text-sm leading-6 font-medium tracking-tight wrap-break-word"
              >
                {title}
              </Heading>
            </div>
          </>
        )}
        <EventTiming
          date={date}
          time={time}
          durationMinutes={durationMinutes}
          isUpcoming={state === "upcoming"}
          repeating={Boolean(scheduledEvent?.seriesId)}
        />
        <EventTileStatus
          state={state}
          justCompleted={justCompleted}
          scheduledEvent={scheduledEvent}
        />
        {historyOnly ? (
          result
        ) : (
          <>
            <div className="flex h-3 items-center">
              <Separator variant="secondary" />
            </div>
            <p className="text-xs leading-5 font-medium">{dogName}</p>
            {!isLesson && (
              <>
                <p className="text-xs leading-5 wrap-break-word">
                  {discipline}
                </p>
                <Heading
                  id={titleId}
                  className={cn(
                    "text-sm leading-6 font-medium tracking-tight wrap-break-word",
                    isCompleted && "text-muted",
                  )}
                >
                  {exercise}
                </Heading>
              </>
            )}
            {result}
          </>
        )}
      </article>
      {scheduledEvent &&
        isOpen &&
        (historyOnly ? (
          <TrainingHistoryDialog event={scheduledEvent} onClose={close} />
        ) : (
          <ScheduledExerciseDialog event={scheduledEvent} onClose={close} />
        ))}
    </>
  );
}
