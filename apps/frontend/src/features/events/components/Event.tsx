import { type ReactNode, useId, useRef, useState } from "react";
import type { ScheduledEvent } from "../api/eventsQueryOptions";
import type { DraggedEvent } from "../lib/calendarDrag";
import {
  CircleCheck,
  CircleExclamation,
  CirclePause,
  Clock,
  Comment,
  GraduationCap,
  Video,
  Stopwatch,
} from "@gravity-ui/icons";
import { Button, Separator } from "@heroui/react";
import { useDrag } from "react-aria";
import { useTranslation } from "react-i18next";

import { useJustChanged } from "@/hooks/useJustChanged";
import { withViewTransition } from "@/lib/motion";
import { cn, transitionName } from "@/lib/utils";

import { scheduledEventDragType } from "../lib/calendarDrag";
import { RatingStars } from "./RatingStars";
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
  /** A quick action in the bottom right corner, above the button that opens the tile. */
  action?: ReactNode;
};

const backgrounds = {
  upcoming: "bg-background",
  completed: "bg-background",
  unfinished: "bg-event-tile-warning",
};

const accents = {
  upcoming: "bg-surface-tertiary",
  // DESIGN.md: done is the accent; green is only for an improvement.
  completed: "bg-accent",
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
  action,
}: EventProps) {
  const { t, i18n } = useTranslation();
  const titleId = useId();
  const isLesson = kind === "lesson";
  const title = isLesson ? t(($) => $.lesson.title) : (exercise ?? "");
  const [isOpen, setIsOpen] = useState(false);
  // The tile grows into its dialog and shrinks back (view transition). It
  // carries the shared name only during the morph; a permanent name would
  // make it fly on every route change and break the calendar's period slide.
  const tileRef = useRef<HTMLElement>(null);
  const setTileName = (name: string) => {
    if (tileRef.current) tileRef.current.style.viewTransitionName = name;
  };
  const morphName = transitionName(
    "event",
    scheduledEvent?.id ?? "",
  ).viewTransitionName;
  const open = () => {
    setTileName(morphName);
    void withViewTransition(() => {
      setTileName("");
      setIsOpen(true);
    });
  };
  const close = () => {
    void withViewTransition(() => {
      setIsOpen(false);
      setTileName(morphName);
    }).finally(() => setTileName(""));
  };
  const isUpcoming = state === "upcoming";
  const isCompleted = state === "completed";
  const StatusIcon = isCompleted ? CircleCheck : CircleExclamation;
  const justCompleted = useJustChanged(state, "completed");
  // Pointer dragging only; keyboard and touch users move a training from its dialog.
  const { dragProps, isDragging } = useDrag({
    isDisabled: !isDraggable || !scheduledEvent || historyOnly || isCompleted,
    hasDragButton: true,
    getAllowedDropOperations: () => ["move"],
    getItems: () => [
      {
        [scheduledEventDragType]: JSON.stringify({
          id: scheduledEvent!.id,
          startsAt: scheduledEvent!.startsAt,
          durationMinutes: scheduledEvent!.durationMinutes,
        } satisfies DraggedEvent),
      },
    ],
  });

  // Figma Event `Show rating` / `Show note` / `Show video`: what a done
  // training holds, so a handler sees it without opening the tile.
  const result = isCompleted && scheduledEvent && (
    <>
      {scheduledEvent.rating != null && (
        <div className="pt-1">
          <RatingStars rating={scheduledEvent.rating} small />
        </div>
      )}
      {scheduledEvent.note && (
        <p className="flex items-center gap-1 pt-1 text-xs leading-5 text-muted">
          <Comment className="size-3 shrink-0" aria-hidden="true" />
          {t(($) => $.training.note)}
        </p>
      )}
      {scheduledEvent.hasVideo && (
        <p className="flex items-center gap-1 pt-1 text-xs leading-5 text-muted">
          <Video className="size-3 shrink-0" aria-hidden="true" />
          {t(($) => $.events.video)}
        </p>
      )}
    </>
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
            className="absolute inset-0 z-10 h-full w-full rounded-[inherit] bg-transparent"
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
            <div
              className={cn(
                "relative flex items-center gap-1.5 pb-3",
                isCompleted && "text-accent-foreground",
              )}
            >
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
        <p
          className={cn(
            "flex items-center gap-1 text-xs leading-5",
            isUpcoming ? "text-accent-soft-foreground" : "text-muted",
          )}
        >
          <Clock className="size-3 shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            {t(($) => $.events.timeAndDuration, {
              time: date
                ? t(($) => $.events.dateAndTime, {
                    date: new Intl.DateTimeFormat(
                      i18n.resolvedLanguage ?? "cs",
                      {
                        day: "numeric",
                        month: "numeric",
                      },
                    ).format(new Date(`${date}T12:00:00`)),
                    time,
                  })
                : time,
              duration: new Intl.NumberFormat(
                i18n.resolvedLanguage ?? "cs",
              ).format(durationMinutes),
            })}
          </span>
        </p>
        {isUpcoming ? (
          <span className="sr-only">{t(($) => $.events.upcoming)}</span>
        ) : (
          <p
            className={cn(
              "flex items-center gap-1 text-xs leading-5",
              isCompleted
                ? "text-accent-soft-foreground"
                : "text-warning-soft-foreground",
            )}
          >
            <StatusIcon
              className={cn(
                "size-3 shrink-0",
                isCompleted ? "text-accent" : "text-warning",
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
        {historyOnly ? (
          result
        ) : (
          <>
            <div className="flex h-3 items-center">
              <Separator variant="secondary" />
            </div>
            <p
              className={cn(
                "text-xs leading-5 font-medium text-muted",
                // A lesson ends here: keep the text clear of the action.
                action && isLesson && "pr-24",
              )}
            >
              {dogName}
            </p>
            {!isLesson && (
              <>
                <p className="text-xs leading-5 wrap-break-word text-muted">
                  {discipline}
                </p>
                <Heading
                  id={titleId}
                  className={cn(
                    "text-sm leading-6 font-medium tracking-tight wrap-break-word",
                    isCompleted && "text-muted",
                    action && "pr-24",
                  )}
                >
                  {exercise}
                </Heading>
              </>
            )}
            {action && (
              // Bottom right, beside the last line, so the tile gets no taller.
              <div className="relative z-20 -mt-6 -mb-0.5 self-end">
                {action}
              </div>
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
