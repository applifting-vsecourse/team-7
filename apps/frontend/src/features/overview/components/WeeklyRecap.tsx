import { type CSSProperties, useId } from "react";
import type {
  WeeklyRecapData,
  WeeklyStatsData,
} from "../api/overviewQueryOptions";
import { ArrowDown, ArrowUp, Sparkles } from "@gravity-ui/icons";
import { Chip } from "@heroui/react";
import { addDays, format, parseISO } from "date-fns";
import { useTranslation } from "react-i18next";

import { useCountUp } from "@/hooks/useCountUp";
import { pluralForm } from "@/lib/plural";
import { cn } from "@/lib/utils";

import { displayRate } from "@/features/dogs/lib/displayRate";

/**
 * US-011 / US-019: last week in numbers, on the statistics tab. Copying its
 * plan belongs to this week (`CopyWeekPlan`).
 */
export function WeeklyRecap({
  recap,
  stats,
}: {
  recap: WeeklyRecapData;
  /** Its weekly histories hold last week's success and satisfaction. */
  stats: WeeklyStatsData;
}) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const locale = i18n.resolvedLanguage ?? "cs";
  const completed = Math.round(useCountUp(recap.completed));
  const date = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "numeric",
  });
  const at = (day: string) => new Date(`${day}T12:00:00`);
  const before = format(addDays(parseISO(recap.weekStart), -7), "yyyy-MM-dd");
  const successOf = (week: string) =>
    stats.successHistory.find((entry) => entry.weekStart === week)
      ?.successRate ?? null;
  const ratingOf = (week: string) =>
    stats.satisfactionHistory.find((entry) => entry.weekStart === week)
      ?.rating ?? null;
  const success = successOf(recap.weekStart);
  const successBefore = successOf(before);
  const rating = ratingOf(recap.weekStart);
  const ratingBefore = ratingOf(before);
  const percent = (rate: number) => Math.round(displayRate(rate) * 100);
  const signed = (value: number, digits: number) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      signDisplay: "exceptZero",
    }).format(value);
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
  const activeDays = recap.perDay.filter(Boolean).length;

  return (
    <section
      aria-labelledby={headingId}
      className="flex h-full w-full min-w-0 flex-col gap-3"
    >
      {/* Only the heading sits above the card, so its top edge lines up
          with the weekly trends card beside it. */}
      <h2
        id={headingId}
        className="flex items-center gap-2 text-xl leading-7 font-semibold tracking-tight"
      >
        <Sparkles
          className="size-5 shrink-0 animate-pop text-accent"
          aria-hidden="true"
        />
        {t(($) => $.weeklyRecap.lastWeek)}
      </h2>
      <div className="relative flex flex-1 flex-col gap-3 rounded-2xl p-4 shadow-card highlight-surface">
        <p className="text-sm leading-6 text-muted">
          {t(($) => $.weeklyRecap.subtitle, {
            dogs: recap.dogs.map((dog) => dog.name).join(", "),
            start: date.format(at(recap.weekStart)),
            end: date.format(at(recap.weekEnd)),
          })}
        </p>
        <dl className="grid stagger grid-cols-2 gap-x-4 gap-y-2">
          <div className="flex flex-col gap-1">
            <dt className="text-sm leading-6 text-muted">
              {t(($) => $.weeklyRecap.trainings)}
            </dt>
            <dd className="text-xl leading-7 font-semibold tracking-tight tabular-nums">
              {completed}
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-sm leading-6 text-muted">
              {t(($) => $.weeklyRecap.time)}
            </dt>
            <dd className="text-xl leading-7 font-semibold tracking-tight">
              {recap.minutes < 60
                ? t(($) => $.weeklyStats.durationMinutes, {
                    minutes: recap.minutes,
                  })
                : t(($) => $.weeklyStats.duration, {
                    hours: Math.floor(recap.minutes / 60),
                    minutes: recap.minutes % 60,
                  })}
            </dd>
          </div>
          {success !== null && (
            <Metric
              label={t(($) => $.weeklyRecap.successRate)}
              value={`${percent(success)} %`}
              change={
                successBefore === null
                  ? null
                  : percent(success) - percent(successBefore)
              }
              format={(change) =>
                t(($) => $.weeklyRecap.pointsChange, {
                  value: signed(change, 0),
                })
              }
            />
          )}
          {rating !== null && (
            <Metric
              label={t(($) => $.weeklyRecap.satisfaction)}
              value={t(($) => $.weeklyStats.rating, {
                value: new Intl.NumberFormat(locale, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                }).format(rating),
              })}
              change={
                ratingBefore === null
                  ? null
                  : Math.round((rating - ratingBefore) * 10) / 10
              }
              format={(change) => signed(change, 1)}
            />
          )}
          {recap.biggestGain && (
            <div className="col-span-2 flex min-w-0 flex-col gap-1">
              <dt className="text-sm leading-6 text-muted">
                {t(($) => $.weeklyRecap.biggestGain)}
              </dt>
              <dd className="flex flex-wrap items-center gap-2">
                <span className="font-medium">
                  {t(($) => $.weeklyRecap.gainExercise, {
                    dog: recap.biggestGain.dog.name,
                    exercise: recap.biggestGain.exercise.name,
                  })}
                </span>
                <Chip color="success" size="sm" className="shine">
                  <ArrowUp className="size-3" aria-hidden="true" />
                  <Chip.Label>
                    {t(($) => $.exerciseDetail.progressDelta, {
                      delta: recap.biggestGain.delta,
                    })}
                  </Chip.Label>
                </Chip>
              </dd>
            </div>
          )}
        </dl>
        <div className="mt-auto flex flex-col gap-1">
          <p className="text-sm leading-6 text-muted">
            {t(($) => $.weeklyRecap.activeDays[pluralForm(activeDays)], {
              count: activeDays,
            })}
          </p>
          <ol className="grid grid-cols-7 gap-1">
            {recap.perDay.map((count, index) => {
              const day = weekday.format(
                addDays(parseISO(recap.weekStart), index),
              );
              return (
                <li
                  key={index}
                  className="flex min-w-0 flex-col items-center gap-1 text-xs leading-4 text-muted"
                >
                  <span aria-hidden="true">{day}</span>
                  <span
                    aria-label={t(($) => $.weeklyRecap.dayDone, {
                      day,
                      count,
                    })}
                    className={cn(
                      "flex size-6 items-center justify-center rounded-full text-xs font-semibold",
                      count
                        ? "animate-pop bg-accent text-accent-foreground stagger-delay"
                        : "ring-1 ring-border ring-inset",
                    )}
                    style={{ "--i": index } as CSSProperties}
                  >
                    {count || null}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

/** A number of the week with its change against the week before (green only
 * for a gain). */
function Metric({
  label,
  value,
  change,
  format,
}: {
  label: string;
  value: string;
  change: number | null;
  format: (change: number) => string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-sm leading-6 text-muted">{label}</dt>
      <dd className="flex flex-wrap items-center gap-2">
        <span className="text-xl leading-7 font-semibold tracking-tight tabular-nums">
          {value}
        </span>
        {change !== null && change !== 0 && (
          <Chip size="sm" color={change > 0 ? "success" : "default"}>
            {change > 0 ? (
              <ArrowUp className="size-3" aria-hidden="true" />
            ) : (
              <ArrowDown className="size-3" aria-hidden="true" />
            )}
            <Chip.Label>{format(change)}</Chip.Label>
          </Chip>
        )}
      </dd>
    </div>
  );
}
