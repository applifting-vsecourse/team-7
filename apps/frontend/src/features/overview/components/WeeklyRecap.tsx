import { useId } from "react";
import type { WeeklyRecapData } from "../api/overviewQueryOptions";
import { ArrowUp, Sparkles } from "@gravity-ui/icons";
import { Chip } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { useCountUp } from "@/hooks/useCountUp";

/**
 * US-011 / US-019: last week in numbers, on the statistics tab. Copying its
 * plan belongs to this week (`CopyWeekPlan`).
 */
export function WeeklyRecap({ recap }: { recap: WeeklyRecapData }) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const locale = i18n.resolvedLanguage ?? "cs";
  const completed = Math.round(useCountUp(recap.completed));
  const date = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "numeric",
  });
  const at = (day: string) => new Date(`${day}T12:00:00`);

  return (
    <section
      aria-labelledby={headingId}
      className="flex h-full w-full min-w-0 flex-col gap-4"
    >
      <div className="flex w-full flex-wrap items-end justify-between gap-2">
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
        <p className="text-sm leading-6 text-muted">
          {t(($) => $.weeklyRecap.subtitle, {
            dogs: recap.dogs.map((dog) => dog.name).join(", "),
            start: date.format(at(recap.weekStart)),
            end: date.format(at(recap.weekEnd)),
          })}
        </p>
      </div>
      <div className="relative flex flex-1 flex-col gap-4 rounded-2xl p-4 shadow-card highlight-surface">
        <dl className="grid stagger grid-cols-2 gap-4">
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
      </div>
    </section>
  );
}
