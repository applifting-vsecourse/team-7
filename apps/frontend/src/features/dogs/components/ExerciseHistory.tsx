import type { ReactNode } from "react";
import { Calendar } from "@gravity-ui/icons";
import { ScrollShadow } from "@heroui/react";
import { format, parseISO } from "date-fns";
import { useTranslation } from "react-i18next";

import { EmptyState } from "@/features/disciplines/components/EmptyState";
import { useExerciseHistoryScroll } from "@/features/dogs/hooks/useExerciseHistoryScroll";
import { groupExerciseHistory } from "@/features/dogs/lib/exerciseHistory";
import type { ScheduledEvent } from "@/features/events/api/eventsQueryOptions";
import { Event } from "@/features/events/components/Event";

type Props = {
  history: ScheduledEvent[];
  dogName: string;
  disciplineName: string;
  exerciseName: string;
  emptyDescription: string;
  emptyAction?: ReactNode;
};

export function ExerciseHistory({
  history,
  dogName,
  disciplineName,
  exerciseName,
  emptyDescription,
  emptyAction,
}: Props) {
  const { t, i18n } = useTranslation();
  const scroller = useExerciseHistoryScroll(history.length);
  const days = groupExerciseHistory(history);
  const dateFormatter = new Intl.DateTimeFormat(i18n.resolvedLanguage ?? "cs", {
    day: "numeric",
    month: "numeric",
  });
  const weekdayFormatter = new Intl.DateTimeFormat(
    i18n.resolvedLanguage ?? "cs",
    { weekday: "short" },
  );
  return (
    <section
      className="flex min-w-0 flex-col gap-3"
      aria-labelledby="exercise-history-heading"
    >
      <h2
        id="exercise-history-heading"
        className="text-2xl font-semibold tracking-tight"
      >
        {t(($) => $.exerciseDetail.history)}
      </h2>
      {history.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title={t(($) => $.exerciseDetail.emptyTitle)}
          description={emptyDescription}
          action={emptyAction}
        />
      ) : (
        <ScrollShadow
          ref={scroller}
          orientation="horizontal"
          className="w-full pb-3"
          tabIndex={0}
          role="region"
          aria-labelledby="exercise-history-heading"
        >
          <div className="flex w-max items-start gap-3 px-3 py-2">
            {[...days].map(([key, events]) => {
              const date = parseISO(key);
              return (
                <section
                  key={key}
                  aria-label={dateFormatter.format(date)}
                  className="flex w-calendar-cell shrink-0 flex-col gap-3"
                >
                  <h3 className="flex items-baseline gap-2 px-2 font-medium">
                    <span className="text-sm text-muted">
                      {weekdayFormatter.format(date)}
                    </span>
                    <time dateTime={key} className="text-base">
                      {dateFormatter.format(date)}
                    </time>
                  </h3>
                  <ul className="flex flex-col gap-3">
                    {events.map((event) => (
                      <li key={event.id}>
                        <Event
                          scheduledEvent={event}
                          historyOnly
                          dogName={dogName}
                          discipline={disciplineName}
                          exercise={exerciseName}
                          time={format(
                            parseISO(event.completedAt ?? event.startsAt),
                            "HH:mm",
                          )}
                          durationMinutes={event.durationMinutes}
                          state={event.completedAt ? "completed" : "unfinished"}
                          headingLevel="h4"
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </ScrollShadow>
      )}
    </section>
  );
}
