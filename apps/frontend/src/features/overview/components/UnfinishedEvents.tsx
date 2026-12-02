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
 * US-019: overdue trainings grouped by age so they don't pile up: this week,
 * last week, and older ones folded away. Each can be moved to today.
 */
export function UnfinishedEvents({
  events,
  weekStart,
  today,
}: {
  events: Unfinished[];
  weekStart: string;
  today: string;
}) {
  const { t } = useTranslation();
  const headingId = useId();
  const [showOlder, setShowOlder] = useState(false);
  const move = useMoveEvent();
  const lastWeek = format(addDays(parseISO(weekStart), -7), "yyyy-MM-dd");
  const groups = [
    {
      key: "this-week",
      title: t(($) => $.overview.unfinished.thisWeek),
      events: events.filter((event) => event.date >= weekStart),
    },
    {
      key: "last-week",
      title: t(($) => $.overview.unfinished.lastWeek),
      events: events.filter(
        (event) => event.date >= lastWeek && event.date < weekStart,
      ),
    },
    {
      key: "older",
      title: t(($) => $.overview.unfinished.older),
      events: events.filter((event) => event.date < lastWeek),
    },
  ].filter((group) => group.events.length > 0);

  const toToday = (event: Unfinished) =>
    move.mutate({
      id: event.id,
      startsAt: new Date(`${today}T${event.time}:00`),
      durationMinutes: event.durationMinutes,
    });

  return (
    <PresenceSection
      aria-labelledby={headingId}
      className="flex w-full min-w-0 flex-col gap-4"
    >
      <h2
        id={headingId}
        className="text-xl leading-7 font-semibold tracking-tight text-warning-soft-foreground"
      >
        {t(($) => $.calendar.unfinished)}
      </h2>
      {groups.length === 0 && (
        <p className="animate-enter text-sm leading-6 text-muted">
          {t(($) => $.overview.unfinished.empty)}
        </p>
      )}
      {groups.map((group) => {
        const folded = group.key === "older" && !showOlder;
        return (
          <section
            key={group.key}
            aria-label={group.title}
            className="flex flex-col gap-3"
          >
            <h3 className="flex items-center justify-between gap-2 text-sm leading-6 font-semibold">
              {group.title}
              <span className="font-medium text-muted tabular-nums">
                {group.events.length}
              </span>
            </h3>
            {!folded && (
              <PresenceList className="flex stagger flex-col gap-3">
                {group.events.map((event) => (
                  <PresenceItem key={event.id}>
                    <Event
                      {...event}
                      headingLevel="h4"
                      action={
                        <Button
                          size="sm"
                          variant="tertiary"
                          aria-label={t(
                            ($) => $.overview.unfinished.moveTodayFor,
                            { name: event.exercise ?? "" },
                          )}
                          isPending={
                            move.isPending && move.variables.id === event.id
                          }
                          onPress={() => toToday(event)}
                        >
                          <ArrowRightToLine
                            className="size-4"
                            aria-hidden="true"
                          />
                          {t(($) => $.overview.unfinished.moveToday)}
                        </Button>
                      }
                    />
                  </PresenceItem>
                ))}
              </PresenceList>
            )}
            {group.key === "older" && (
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
                        $.overview.unfinished.showOlder[
                          pluralForm(group.events.length)
                        ],
                      { count: group.events.length },
                    )}
                <ChevronDown
                  className={cn(
                    "size-4 state-colors",
                    showOlder && "rotate-180",
                  )}
                  aria-hidden="true"
                />
              </Button>
            )}
          </section>
        );
      })}
    </PresenceSection>
  );
}
