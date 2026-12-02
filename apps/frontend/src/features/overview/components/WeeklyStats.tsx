import { useId } from "react";
import type { WeeklyStatsData } from "../api/overviewQueryOptions";
import { ChartLine, CircleCheck, Clock, Flame } from "@gravity-ui/icons";
import { ProgressCircle } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { useCountUp } from "@/hooks/useCountUp";

/**
 * This week's progress (US-007). Satisfaction and success over the weeks are
 * statistics of finished weeks, so they live on the statistics tab
 * (`WeeklyTrends`, US-019).
 */
export function WeeklyStats({ data }: { data: WeeklyStatsData }) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const locale = i18n.resolvedLanguage ?? "cs";
  // The headline numbers count up when the overview opens.
  const streakWeeks = Math.round(useCountUp(data.streakWeeks));
  const trainingMinutes = Math.round(useCountUp(data.trainingMinutes));
  const dateFormat = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "numeric",
  });
  const formatDate = (date: string) =>
    dateFormat.format(new Date(`${date}T12:00:00`));
  const completedLabel = t(($) => $.weeklyStats.completed, {
    completed: data.completedExercises,
    total: data.plannedExercises,
  });
  const remaining = Math.max(
    0,
    data.plannedExercises - data.completedExercises,
  );
  const remainingLabel =
    remaining === 1
      ? t(($) => $.weeklyStats.remainingOne, { count: remaining })
      : remaining >= 2 && remaining <= 4
        ? t(($) => $.weeklyStats.remainingFew, { count: remaining })
        : t(($) => $.weeklyStats.remaining, { count: remaining });
  const metrics = [
    {
      label: t(($) => $.weeklyStats.streak),
      icon: Flame,
      color: "text-warning",
      value: t(($) => $.weeklyStats.streakValue, {
        value: new Intl.NumberFormat(locale, {
          style: "unit",
          unit: "week",
          unitDisplay: "long",
        }).format(streakWeeks),
      }),
    },
    {
      label: t(($) => $.weeklyStats.trainingTime),
      icon: Clock,
      color: "text-accent",
      value: t(($) => $.weeklyStats.duration, {
        hours: Math.floor(trainingMinutes / 60),
        minutes: trainingMinutes % 60,
      }),
    },
  ];

  return (
    <section
      aria-labelledby={headingId}
      className="flex w-full min-w-0 flex-col gap-4"
    >
      {/* Same height as the calendar's header row beside it. */}
      <div className="flex min-h-8 w-full flex-wrap items-center justify-between gap-2">
        <h2
          id={headingId}
          className="flex items-center gap-2 text-xl leading-7 font-semibold tracking-tight"
        >
          <ChartLine
            className="size-5 shrink-0 text-accent"
            aria-hidden="true"
          />
          {t(($) => $.weeklyStats.title)}
        </h2>
        <p className="text-sm leading-6 text-muted">
          {t(($) => $.weeklyStats.dateRange, {
            start: formatDate(data.weekStart),
            end: formatDate(data.weekEnd),
          })}
        </p>
      </div>

      {/* Dense, so the card is as tall as the day strip beside it. */}
      <div className="flex w-full flex-col gap-2 rounded-2xl bg-background p-3 shadow-surface">
        <div className="flex items-center gap-3">
          <ProgressCircle
            aria-label={completedLabel}
            value={data.completedExercises}
            maxValue={Math.max(1, data.plannedExercises)}
            className="shrink-0"
          >
            <ProgressCircle.Track>
              <ProgressCircle.TrackCircle />
              <ProgressCircle.FillCircle />
            </ProgressCircle.Track>
          </ProgressCircle>
          <div className="min-w-0 flex-1">
            <p className="text-sm leading-5 font-medium">{completedLabel}</p>
            <p className="text-xs leading-5 text-muted">{remainingLabel}</p>
          </div>
          <dl className="flex shrink-0 flex-col items-end">
            {metrics.map(({ label, icon: Icon, color, value }) => (
              <div key={label} className="flex items-center gap-1">
                <dt className="sr-only">{label}</dt>
                <Icon
                  className={`size-3.5 shrink-0 ${color}`}
                  aria-hidden="true"
                />
                <dd className="text-xs leading-5 font-semibold whitespace-nowrap">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        {/* One row would only repeat the circle (US-007). */}
        {data.dogProgress.length > 1 && (
          <ul
            aria-label={t(($) => $.weeklyStats.dogProgressLabel)}
            className="flex flex-wrap gap-x-3 gap-y-1 text-xs leading-5"
          >
            {data.dogProgress.map(({ dog, completed, planned }) => (
              <li key={dog.id} className="flex min-w-0 items-center gap-1">
                <span className="min-w-0 truncate">{dog.name}</span>
                {completed === planned && (
                  <CircleCheck
                    className="size-3.5 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                )}
                <span className="shrink-0 text-muted tabular-nums">
                  {t(($) => $.weeklyStats.dogProgress, {
                    completed,
                    total: planned,
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
        {data.streakPaused && (
          <p className="text-xs leading-5 text-muted">
            {t(($) => $.weeklyStats.streakPaused)}
          </p>
        )}
      </div>
    </section>
  );
}
