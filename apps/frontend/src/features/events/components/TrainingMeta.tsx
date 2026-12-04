import type { ScheduledEvent } from "../api/eventsQueryOptions";
import { Calendar, Clock, Flag } from "@gravity-ui/icons";
import { format, parseISO } from "date-fns";
import { useTranslation } from "react-i18next";

import { DogAvatar } from "@/features/dogs/components/DogAvatar";

/** Shared exercise context card, also used above the move form. */
export function TrainingMeta({
  event,
  showName = false,
}: {
  event: ScheduledEvent;
  showName?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? "cs";
  const date = parseISO(event.completedAt ?? event.startsAt);
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-surface p-4 text-sm leading-6">
      {showName && (
        <p className="font-medium">
          {event.exercise?.name ?? t(($) => $.lesson.title)}
        </p>
      )}
      {event.exercise && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 wrap-anywhere">
            {event.exercise.goal.discipline.name}
          </span>
          <span aria-hidden="true">·</span>
          <span className="flex min-w-0 items-center gap-1 wrap-anywhere">
            <Flag className="size-4 shrink-0 text-warning" aria-hidden="true" />
            {event.exercise.goal.name}
          </span>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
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
        <span className="flex min-w-0 items-center gap-2">
          <DogAvatar dog={event.dog} className="size-6" />
          <span className="wrap-anywhere">{event.dog.name}</span>
        </span>
      </div>
    </div>
  );
}
