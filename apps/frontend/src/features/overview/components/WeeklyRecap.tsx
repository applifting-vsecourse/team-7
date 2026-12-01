import { type CSSProperties, useId, useState } from "react";
import type { WeeklyRecapData } from "../api/overviewQueryOptions";
import { ArrowUp, CircleCheck, Copy, Sparkles } from "@gravity-ui/icons";
import { Button, buttonVariants, Chip, Separator } from "@heroui/react";
import { Link } from "@tanstack/react-router";
import { addDays, format, parseISO } from "date-fns";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";
import { Burst } from "@/components/Burst";
import { useCountUp } from "@/hooks/useCountUp";
import { pluralForm } from "@/lib/plural";
import { cn } from "@/lib/utils";

import { useCopyWeek } from "../hooks/useCopyWeek";

/**
 * US-011: Sunday to Tuesday, what the handler did in the week and next week's
 * plan in one tap. `weekStart` is the current week, to tell "this" from "last".
 */
export function WeeklyRecap({
  recap,
  weekStart,
  hideHeading = false,
}: {
  recap: WeeklyRecapData;
  weekStart: string;
  /** Inside the mobile summary tabs, the tab names the card (US-017). */
  hideHeading?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const locale = i18n.resolvedLanguage ?? "cs";
  const [copies, setCopies] = useState(0);
  const copy = useCopyWeek(() => setCopies(copies + 1));
  const completed = Math.round(useCountUp(recap.completed));
  const planned = recap.nextWeek.planned;
  const total = planned.reduce((sum, count) => sum + count, 0);
  const days = planned.filter(Boolean).length;
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
  const date = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "numeric",
  });
  const at = (day: string) => new Date(`${day}T12:00:00`);
  // On Sunday the recap is about this week and the plan about the next one.
  const isThisWeek = recap.weekStart === weekStart;
  const dayCount = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "day",
    unitDisplay: "long",
  }).format(days);

  return (
    <section
      aria-labelledby={headingId}
      className="flex w-full min-w-0 flex-col gap-4"
    >
      {/* Same header row as WeeklyStats, so the two sit side by side. */}
      <div className="flex w-full flex-wrap items-end justify-between gap-2">
        <h2
          id={headingId}
          className={cn(
            "flex items-center gap-2 text-xl leading-7 font-semibold tracking-tight",
            hideHeading && "sr-only",
          )}
        >
          <Sparkles
            className="size-5 shrink-0 animate-pop text-accent"
            aria-hidden="true"
          />
          {isThisWeek
            ? t(($) => $.weeklyRecap.thisWeek)
            : t(($) => $.weeklyRecap.lastWeek)}
        </h2>
        <p className="text-sm leading-6 text-muted">
          {t(($) => $.weeklyRecap.subtitle, {
            dogs: recap.dogs.map((dog) => dog.name).join(", "),
            start: date.format(at(recap.weekStart)),
            end: date.format(at(recap.weekEnd)),
          })}
        </p>
      </div>
      <div
        className={cn(
          "relative flex flex-1 flex-col gap-4 rounded-2xl p-4 shadow-card highlight-surface",
          total === 0 && "glow",
        )}
      >
        <dl className="grid stagger gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1">
            <dt className="text-sm leading-6 text-muted">
              {t(($) => $.weeklyRecap.trainings)}
            </dt>
            <dd className="text-2xl leading-8 font-semibold tracking-tight tabular-nums">
              {completed}
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-sm leading-6 text-muted">
              {t(($) => $.weeklyRecap.time)}
            </dt>
            <dd className="text-2xl leading-8 font-semibold tracking-tight">
              {t(($) => $.weeklyStats.duration, {
                hours: Math.floor(recap.minutes / 60),
                minutes: recap.minutes % 60,
              })}
            </dd>
          </div>
          {recap.biggestGain && (
            <div className="flex min-w-0 flex-col gap-1">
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
        <Separator />
        <div className="relative flex flex-col gap-4">
          <h3 className="text-base leading-6 font-semibold tracking-tight">
            {recap.nextWeek.weekStart === weekStart
              ? t(($) => $.weeklyRecap.planThisWeek)
              : t(($) => $.weeklyRecap.planNextWeek)}
          </h3>
          <ol className="grid max-w-md grid-cols-7 gap-2">
            {planned.map((count, index) => {
              const day = format(
                addDays(parseISO(recap.nextWeek.weekStart), index),
                "yyyy-MM-dd",
              );
              return (
                <li
                  key={day}
                  className="flex flex-col items-center gap-1 text-xs text-muted"
                >
                  <span aria-hidden="true">{weekday.format(at(day))}</span>
                  <span
                    aria-label={t(($) => $.weeklyRecap.dayPlan, {
                      day: weekday.format(at(day)),
                      count,
                    })}
                    className={cn(
                      "flex size-9 items-center justify-center rounded-full text-sm font-semibold state-colors",
                      count
                        ? "animate-pop bg-accent text-accent-foreground stagger-delay"
                        : "bg-default text-muted",
                    )}
                    style={{ "--i": index } as CSSProperties}
                  >
                    {count || "–"}
                  </span>
                </li>
              );
            })}
          </ol>
          {copies > 0 && <Burst key={copies} />}
          {total > 0 ? (
            <p className="flex animate-enter items-center gap-2 text-sm leading-6 font-medium">
              <CircleCheck
                className="size-4 shrink-0 text-accent"
                aria-hidden="true"
              />
              {t(($) => $.weeklyRecap.ready[pluralForm(total)], {
                count: total,
                days: dayCount,
              })}
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm leading-6 text-muted">
                {t(($) => $.weeklyRecap.empty)}
              </p>
              <div className="flex flex-wrap gap-3">
                <Button
                  className="flex-auto sm:flex-none"
                  isPending={copy.isPending}
                  onPress={() => copy.mutate(recap.weekStart)}
                >
                  <Copy className="size-4" aria-hidden="true" />
                  {isThisWeek
                    ? t(($) => $.weeklyRecap.copyThisWeek)
                    : t(($) => $.weeklyRecap.copy)}
                </Button>
                <Link
                  to={ROUTES.calendar}
                  className={buttonVariants({
                    variant: "tertiary",
                    className: "flex-auto sm:flex-none",
                  })}
                >
                  {t(($) => $.weeklyRecap.planManually)}
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
