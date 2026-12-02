import { useId, useState } from "react";
import { ArrowRightToLine, ChevronDown } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { addDays, format, parseISO } from "date-fns";
import { useTranslation } from "react-i18next";

import {
  PresenceItem,
  PresenceList,
  PresenceSection,
} from "@/components/PresenceList";
import { pluralForm } from "@/lib/plural";
import { cn } from "@/lib/utils";

import { Event, type EventProps } from "@/features/events/components/Event";
import { useMoveEvent } from "@/features/events/hooks/useMoveEvent";

type Unfinished = EventProps & { id: string; date: string };

/**
 * US-019: overdue trainings of the last seven days, each movable to today.
 * Older ones stay folded away so the list doesn't pile up. The header row
 * matches the chosen day's, so the tiles of both columns line up.
 */
export function UnfinishedEvents({
  events,
  today,
}: {
  events: Unfinished[];
  today: string;
}) {
  const { t } = useTranslation();
  const headingId = useId();
  const [showOlder, setShowOlder] = useState(false);
  const move = useMoveEvent();
  const weekAgo = format(addDays(parseISO(today), -7), "yyyy-MM-dd");
  // Newest first: the freshest misses are the likeliest to be caught up.
  const recent = events.filter((event) => event.date >= weekAgo).toReversed();
  const older = events.filter((event) => event.date < weekAgo).toReversed();

  const toToday = (event: Unfinished) =>
    move.mutate({
      id: event.id,
      startsAt: new Date(`${today}T${event.time}:00`),
      durationMinutes: event.durationMinutes,
    });
  const tile = (event: Unfinished) => (
    <PresenceItem key={event.id}>
      <Event
        {...event}
        headingLevel="h4"
        action={
          // A light text action on the dog's line, not a second pill.
          <Button
            size="sm"
            variant="ghost"
            className="h-6 gap-1 px-2 text-xs text-accent-soft-foreground"
            aria-label={t(($) => $.overview.unfinished.moveTodayFor, {
              name: event.exercise ?? "",
            })}
            isPending={move.isPending && move.variables.id === event.id}
            onPress={() => toToday(event)}
          >
            <ArrowRightToLine className="size-3.5" aria-hidden="true" />
            {t(($) => $.overview.unfinished.moveToday)}
          </Button>
        }
      />
    </PresenceItem>
  );

  return (
    <PresenceSection
      aria-labelledby={headingId}
      className="flex w-full min-w-0 flex-col gap-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3
          id={headingId}
          className="text-base leading-6 font-semibold tracking-tight text-warning-soft-foreground"
        >
          {t(($) => $.calendar.unfinished)}
        </h3>
        {events.length > 0 && (
          <p className="text-sm leading-6 text-muted tabular-nums">
            {events.length}
          </p>
        )}
      </div>
      {recent.length === 0 && (
        <p className="animate-enter text-sm leading-6 text-muted">
          {t(($) => $.overview.unfinished.empty)}
        </p>
      )}
      <PresenceList className="flex stagger flex-col gap-3">
        {recent.map(tile)}
      </PresenceList>
      {older.length > 0 && (
        <>
          <Button
            size="sm"
            variant="ghost"
            className="self-start"
            aria-expanded={showOlder}
            onPress={() => setShowOlder(!showOlder)}
          >
            {showOlder
              ? t(($) => $.overview.unfinished.hideOlder)
              : t(
                  ($) =>
                    $.overview.unfinished.showOlder[pluralForm(older.length)],
                  { count: older.length },
                )}
            <ChevronDown
              className={cn("size-4", showOlder && "rotate-180")}
              aria-hidden="true"
            />
          </Button>
          {showOlder && (
            <section
              aria-label={t(($) => $.overview.unfinished.older)}
              className="flex flex-col gap-3"
            >
              <PresenceList className="flex stagger flex-col gap-3">
                {older.map(tile)}
              </PresenceList>
            </section>
          )}
        </>
      )}
    </PresenceSection>
  );
}
