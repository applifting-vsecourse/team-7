import { useId } from "react";
import type { WeeklyStatsData } from "../api/overviewQueryOptions";
import { ChartLine, CircleCheck, Clock, Flame } from "@gravity-ui/icons";
import { ProgressCircle, Separator } from "@heroui/react";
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
      className="flex h-full w-full min-w-0 flex-col items-start gap-4"
    >
      <div className="flex w-full flex-wrap items-end justify-between gap-2">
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

      <div className="flex w-full flex-1 flex-col gap-4 rounded-2xl bg-background p-4 shadow-surface">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <ProgressCircle
              aria-label={completedLabel}
              value={data.completedExercises}
              maxValue={Math.max(1, data.plannedExercises)}
              size="lg"
              className="shrink-0"
            >
              <ProgressCircle.Track>
                <ProgressCircle.TrackCircle />
                <ProgressCircle.FillCircle />
              </ProgressCircle.Track>
            </ProgressCircle>
            <p className="text-sm leading-6 font-medium">{completedLabel}</p>
          </div>
          <p className="text-sm leading-6 text-muted">{remainingLabel}</p>
          {/* One row would only repeat the circle (US-007). */}
          {data.dogProgress.length > 1 && (
            <ul
              aria-label={t(($) => $.weeklyStats.dogProgressLabel)}
              className="flex flex-col gap-1 text-sm leading-6"
            >
              {data.dogProgress.map(({ dog, completed, planned }) => (
                <li key={dog.id} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate">{dog.name}</span>
                  {completed === planned && (
                    <CircleCheck
                      className="size-4 shrink-0 text-accent"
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
        </div>

        <div className="flex h-3 items-center">
          <Separator variant="secondary" />
        </div>

        <dl className="grid grid-cols-2 gap-x-8 gap-y-4">
          {metrics.map(({ label, icon: Icon, color, value }) => (
            <div key={label} className="flex flex-col gap-1">
              <dt className="flex items-center gap-1 text-xs leading-5 font-medium text-muted">
                <Icon
                  className={`size-4 shrink-0 ${color}`}
                  aria-hidden="true"
                />
                {label}
              </dt>
              <dd className="text-xl leading-7 font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        {data.streakPaused && (
          <p className="text-sm leading-6 text-muted">
            {t(($) => $.weeklyStats.streakPaused)}
          </p>
        )}
      </div>
    </section>
  );
}
