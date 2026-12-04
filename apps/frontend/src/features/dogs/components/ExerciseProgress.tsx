import { type ReactNode, useLayoutEffect, useRef } from "react";
import { Calendar, Clock, Star, Target } from "@gravity-ui/icons";
import { Alert, ScrollShadow } from "@heroui/react";
import { format, parseISO } from "date-fns";
import { useTranslation } from "react-i18next";

import { EmptyState } from "@/features/disciplines/components/EmptyState";
import type { ScheduledEvent } from "@/features/events/api/eventsQueryOptions";
import { Event } from "@/features/events/components/Event";

import { displayRate } from "../lib/displayRate";
import { exerciseHistory } from "../lib/exerciseHistory";
import { DogStat } from "./DogStat";
import { ExerciseTrendChart } from "./ExerciseTrendChart";

/**
 * An exercise's statistics, training history and trend charts. Shared by the
 * handler's exercise detail and the read-only shared page (Figma SH4b).
 */
export function ExerciseProgress({
  events,
  today,
  dogName,
  disciplineName,
  exerciseName,
  emptyDescription,
  emptyAction,
  successHint,
}: {
  events: ScheduledEvent[];
  today: Date;
  dogName: string;
  disciplineName: string;
  exerciseName: string;
  emptyDescription: string;
  emptyAction?: ReactNode;
  // How to measure an exercise; only the handler can act on it.
  successHint?: string;
}) {
  const { t, i18n } = useTranslation();
  const stats = exerciseHistory(events, today);
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (scroller.current) {
      scroller.current.scrollLeft = scroller.current.scrollWidth;
    }
  }, [stats.history.length]);
  const dateFormatter = new Intl.DateTimeFormat(i18n.resolvedLanguage ?? "cs", {
    day: "numeric",
    month: "numeric",
  });
  // Chart points span years, so their tooltips include the year.
  const chartDateFormatter = new Intl.DateTimeFormat(
    i18n.resolvedLanguage ?? "cs",
    { day: "numeric", month: "numeric", year: "numeric" },
  );
  const percent = new Intl.NumberFormat(i18n.resolvedLanguage ?? "cs", {
    style: "percent",
  });
  const weekdayFormatter = new Intl.DateTimeFormat(
    i18n.resolvedLanguage ?? "cs",
    { weekday: "short" },
  );
  const days = new Map<string, ScheduledEvent[]>();
  for (const event of stats.history) {
    const key = format(
      parseISO(event.completedAt ?? event.startsAt),
      "yyyy-MM-dd",
    );
    days.set(key, [...(days.get(key) ?? []), event]);
  }
  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:gap-x-10">
        <DogStat
          icon={Star}
          tone="warning"
          value={
            stats.average === null
              ? t(($) => $.dogProfile.noData)
              : t(($) => $.exerciseDetail.ratingValue, {
                  rating: new Intl.NumberFormat(i18n.resolvedLanguage ?? "cs", {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  }).format(stats.average),
                })
          }
          label={t(($) => $.exerciseDetail.averageRating)}
        />
        <DogStat
          icon={Clock}
          value={
            stats.lastTraining
              ? dateFormatter.format(parseISO(stats.lastTraining))
              : t(($) => $.dogProfile.noData)
          }
          label={t(($) => $.exerciseDetail.lastTraining)}
        />
        {/* Figma U1 792:28830 "Stat · Úspěšnost". */}
        <DogStat
          icon={Target}
          tone="success"
          value={
            stats.successRate === null
              ? t(($) => $.dogProfile.noData)
              : percent.format(displayRate(stats.successRate))
          }
          label={t(($) => $.exerciseDetail.averageSuccess)}
        />
      </div>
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
        {stats.history.length === 0 ? (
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
                            state={
                              event.completedAt ? "completed" : "unfinished"
                            }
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
      {stats.history.length > 0 && (
        <section
          className="flex w-full max-w-200 flex-col gap-4"
          aria-labelledby="exercise-rating-heading"
        >
          <h2
            id="exercise-rating-heading"
            className="text-2xl font-semibold tracking-tight"
          >
            {t(($) => $.exerciseDetail.chart)}
          </h2>
          {stats.completed.length < 2 ? (
            <Alert status="accent">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>
                  {t(($) => $.exerciseDetail.chartWaiting)}
                </Alert.Title>
              </Alert.Content>
            </Alert>
          ) : (
            <ExerciseTrendChart
              tone="accent"
              label={t(($) => $.exerciseDetail.chart)}
              valueHeader={t(($) => $.training.rating)}
              ticks={[1, 2, 3, 4, 5].map((rating) => (
                <tspan key={rating} className="text-warning">
                  {"★".repeat(rating)}
                  <tspan className="text-muted">{"☆".repeat(5 - rating)}</tspan>
                </tspan>
              ))}
              points={stats.completed.map((event) => ({
                id: event.id,
                date: event.completedAt!,
                value: (event.rating! - 1) / 4,
                text: event.rating,
                title: t(($) => $.exerciseDetail.chartPoint, {
                  date: chartDateFormatter.format(parseISO(event.completedAt!)),
                  rating: event.rating,
                }),
              }))}
            />
          )}
        </section>
      )}
      {/* Figma U1 792:29313 / U2: success chart, points only for measured sessions. */}
      {stats.history.length > 0 && (
        <section
          className="flex w-full max-w-200 flex-col gap-4"
          aria-labelledby="exercise-success-heading"
        >
          <h2
            id="exercise-success-heading"
            className="text-2xl font-semibold tracking-tight"
          >
            {t(($) => $.exerciseDetail.successChart)}
          </h2>
          {stats.measured.length < 2 ? (
            <Alert status="accent">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>
                  {t(($) => $.exerciseDetail.successChartWaiting)}
                </Alert.Title>
                {successHint && (
                  <Alert.Description>{successHint}</Alert.Description>
                )}
              </Alert.Content>
            </Alert>
          ) : (
            <ExerciseTrendChart
              tone="success"
              label={t(($) => $.exerciseDetail.successChart)}
              valueHeader={t(($) => $.weeklyStats.successRate)}
              ticks={[0, 0.25, 0.5, 0.75, 1].map((rate) =>
                percent.format(rate),
              )}
              points={stats.measured.map((event) => {
                const rate = event.successfulAttempts! / event.totalAttempts!;
                return {
                  id: event.id,
                  date: event.completedAt!,
                  value: rate,
                  text: percent.format(displayRate(rate)),
                  title: t(($) => $.exerciseDetail.successChartPoint, {
                    date: chartDateFormatter.format(
                      parseISO(event.completedAt!),
                    ),
                    rate: percent.format(displayRate(rate)),
                  }),
                };
              })}
            />
          )}
        </section>
      )}
    </>
  );
}
