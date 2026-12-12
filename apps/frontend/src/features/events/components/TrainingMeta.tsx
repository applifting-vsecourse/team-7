import { ArrowsRotateRight, Calendar, Clock, Flag } from "@gravity-ui/icons";
import { Chip } from "@heroui/react";
import { format, parseISO } from "date-fns";
import { useTranslation } from "react-i18next";

import { DogAvatar } from "@/entities/dog/components/DogAvatar";
import type { ScheduledEvent } from "@/entities/event/api/eventsQueryOptions";
import { cn } from "@/lib/utils";

/** The exercise's shared context card, also used by schedule and scope forms. */
export function TrainingMeta({
  event,
  showName = false,
  showSchedule = true,
}: {
  event: ScheduledEvent;
  showName?: boolean;
  showSchedule?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? "cs";
  const date = parseISO(event.completedAt ?? event.startsAt);
  const weekdays = [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
  ] as const;
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-surface p-4 text-sm">
      {showName && (
        <p className="text-lg font-medium">
          {event.exercise?.name ?? t(($) => $.lesson.title)}
        </p>
      )}
      {event.exercise && (
        <p className="flex flex-wrap items-center gap-1.5">
          <span>{event.exercise.goal.discipline.name}</span>
          <span aria-hidden="true">·</span>
          <Flag className="size-4 shrink-0 text-warning" aria-hidden="true" />
          <span>{event.exercise.goal.name}</span>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {showSchedule && (
          <>
            <span className="flex items-center gap-2">
              <Calendar className="size-4 shrink-0" aria-hidden="true" />
              <time dateTime={format(date, "yyyy-MM-dd")}>
                {new Intl.DateTimeFormat(locale, {
                  weekday: "short",
                  day: "numeric",
                  month: "numeric",
                }).format(date)}
              </time>
            </span>
            <span className="flex items-center gap-2">
              <Clock className="size-4 shrink-0" aria-hidden="true" />
              {t(($) => $.events.timeAndDuration, {
                time: format(date, "HH:mm"),
                duration: new Intl.NumberFormat(locale).format(
                  event.durationMinutes,
                ),
              })}
            </span>
          </>
        )}
        <span className="flex items-center gap-2">
          <DogAvatar dog={event.dog} className="size-6" />
          {event.dog.name}
        </span>
      </div>
      {event.series && (
        <div
          className="flex flex-wrap items-center gap-2"
          aria-label={t(($) => $.recurrence.repeat)}
        >
          <ArrowsRotateRight className="size-4 shrink-0" aria-hidden="true" />
          <div className="flex gap-1">
            {weekdays.map((key, index) => {
              const selected = event.series!.days.includes(index + 1);
              return (
                <span
                  key={key}
                  className={cn(
                    "flex size-6 items-center justify-center rounded-full text-xs font-medium",
                    selected && "bg-accent-soft text-accent-soft-foreground",
                  )}
                >
                  <span aria-hidden="true">
                    {t(($) => $.recurrence.weekdays[key])}
                  </span>
                  <span className="sr-only">
                    {new Intl.DateTimeFormat(locale, {
                      weekday: "long",
                    }).format(new Date(2026, 10, 30 + index))}
                    {selected ? ` · ${t(($) => $.recurrence.repeat)}` : ""}
                  </span>
                </span>
              );
            })}
          </div>
          <Chip size="sm" variant="secondary">
            <Calendar className="size-3" aria-hidden="true" />
            <Chip.Label>
              {t(($) => $.recurrence.until, {
                date: new Intl.DateTimeFormat(locale, {
                  day: "numeric",
                  month: "numeric",
                }).format(parseISO(event.series.until)),
              })}
            </Chip.Label>
          </Chip>
        </div>
      )}
    </div>
  );
}
