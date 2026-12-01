import { type CSSProperties, useId } from "react";
import type { WeeklyStatsData } from "../api/overviewQueryOptions";
import {
  ChartLine,
  CircleCheck,
  Clock,
  Flame,
  Star,
  Target,
} from "@gravity-ui/icons";
import { Chip, ProgressCircle, Separator } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { useCountUp } from "@/hooks/useCountUp";
import { cn } from "@/lib/utils";

import { LockedFeature } from "@/features/subscription/components/LockedFeature";

import { WeeklySuccessRate } from "./WeeklySuccessRate";

export function WeeklyStats({
  data,
  hideHeading = false,
}: {
  data: WeeklyStatsData;
  /** Inside the mobile summary tabs, the tab names the card (US-017). */
  hideHeading?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const trendId = useId();
  const locale = i18n.resolvedLanguage ?? "cs";
  // The headline numbers count up when the overview opens.
  const streakWeeks = Math.round(useCountUp(data.streakWeeks));
  const trainingMinutes = Math.round(useCountUp(data.trainingMinutes));
  const satisfaction = useCountUp(data.satisfaction ?? 0);
  const successRate = useCountUp(data.successRate ?? 0);
  const dateFormat = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "numeric",
  });
  const ratingFormat = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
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
  const currentIndex = data.satisfactionHistory.findIndex(
    (week) => week.weekStart === data.weekStart,
  );
  const previousWeek = data.satisfactionHistory[currentIndex - 1];
  const previousRating =
    previousWeek &&
    Date.parse(data.weekStart) - Date.parse(previousWeek.weekStart) ===
      7 * 86400000
      ? previousWeek.rating
      : undefined;
  const trend =
    previousRating === undefined || data.satisfaction === null
      ? null
      : data.satisfaction - previousRating;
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
    {
      label: t(($) => $.weeklyStats.satisfaction),
      icon: Star,
      color: "text-warning",
      value:
        data.satisfaction === null
          ? t(($) => $.dogProfile.noRating)
          : t(($) => $.weeklyStats.rating, {
              value: ratingFormat.format(satisfaction),
            }),
    },
    {
      label: t(($) => $.weeklyStats.successRate),
      icon: Target,
      color: "text-warning",
      value:
        data.successRate === null
          ? t(($) => $.weeklyStats.noMeasurement)
          : new Intl.NumberFormat(locale, {
              style: "percent",
              maximumFractionDigits: 0,
            }).format(successRate),
    },
  ];

  return (
    <section
      aria-labelledby={headingId}
      className="flex w-full min-w-0 flex-col items-start gap-4"
    >
      <div className="flex w-full flex-wrap items-end justify-between gap-2">
        <h2
          id={headingId}
          className={cn(
            "flex items-center gap-2 text-xl leading-7 font-semibold tracking-tight",
            hideHeading && "sr-only",
          )}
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
                      className="size-4 shrink-0 text-success"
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

        <div className="flex h-3 items-center">
          <Separator variant="secondary" />
        </div>

        {data.trendsLocked ? (
          <div className="relative min-h-64 overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none flex flex-col gap-6 opacity-35 blur-sm select-none"
            >
              {[false, true].map((success) => (
                <div key={String(success)} className="flex flex-col gap-3">
                  <p className="text-sm font-medium">
                    {success
                      ? t(($) => $.limits.weeklySuccess)
                      : t(($) => $.weeklyStats.weeklySatisfaction)}
                  </p>
                  <div className="flex h-20 items-end justify-around gap-3">
                    {/* Static sample bars (40–75 % of h-20); Free never gets real trends. */}
                    {["h-8", "h-9", "h-12", "h-11", "h-13", "h-15"].map(
                      (height, i) => (
                        <div
                          key={i}
                          className={cn(
                            "w-6 rounded-md",
                            height,
                            success ? "bg-success-soft" : "bg-accent-soft",
                          )}
                        />
                      ),
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="absolute inset-0 flex items-center justify-center px-3">
              <LockedFeature
                centered
                reason="stats"
                title={t(($) => $.limits.statsTitle)}
                description={t(($) => $.limits.statsDescription)}
              />
            </div>
          </div>
        ) : (
          <>
            <figure aria-labelledby={trendId} className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <figcaption
                  id={trendId}
                  className="text-sm leading-6 font-medium"
                >
                  {t(($) => $.weeklyStats.weeklySatisfaction)}
                </figcaption>
                {trend !== null && (
                  <Chip
                    className="animate-enter"
                    color={trend > 0 ? "success" : "default"}
                    size="sm"
                    variant="soft"
                  >
                    <Star width={12} aria-hidden="true" />
                    <Chip.Label>
                      {new Intl.NumberFormat(locale, {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                        signDisplay: "exceptZero",
                      }).format(trend)}
                    </Chip.Label>
                  </Chip>
                )}
              </div>
              {data.satisfactionHistory.length === 0 ? (
                <p className="animate-enter text-xs text-muted">
                  {t(($) => $.weeklyStats.emptyHistory)}
                </p>
              ) : (
                // Bars grow in one after another and ease to new values when the
                // dog filter changes; --bar-height matches the bars' h-14.
                <ol className="flex items-end gap-2 [--bar-height:3.5rem]">
                  {data.satisfactionHistory.map((week, index) => {
                    const isCurrent = week.weekStart === data.weekStart;
                    return (
                      <li
                        key={week.weekStart}
                        className="flex min-w-0 flex-1 flex-col items-center gap-1 text-xs leading-5 text-muted"
                        style={
                          {
                            "--ratio":
                              Math.min(5, Math.max(0, week.rating)) / 5,
                            "--i": index,
                          } as CSSProperties
                        }
                      >
                        <span
                          className={cn(
                            "bar-label",
                            isCurrent && "font-medium text-accent",
                          )}
                        >
                          {ratingFormat.format(week.rating)}
                        </span>
                        <div
                          aria-hidden="true"
                          className={cn(
                            "h-14 w-6 max-w-full rounded-md bar-fill",
                            isCurrent ? "bg-accent" : "bg-accent-soft",
                          )}
                        />
                        <time
                          dateTime={week.weekStart}
                          className="whitespace-nowrap"
                        >
                          {formatDate(week.weekStart)}
                        </time>
                      </li>
                    );
                  })}
                </ol>
              )}
            </figure>
            <div className="flex h-3 items-center">
              <Separator variant="secondary" />
            </div>
            <WeeklySuccessRate data={data} />
          </>
        )}
      </div>
    </section>
  );
}
