import { type CSSProperties, useId } from "react";
import type { MonthlyRecapData } from "../api/overviewQueryOptions";
import { ArrowDown, ArrowUp } from "@gravity-ui/icons";
import { Chip } from "@heroui/react";
import { addDays, parseISO } from "date-fns";
import { useTranslation } from "react-i18next";

import { useCountUp } from "@/hooks/useCountUp";
import { pluralForm } from "@/lib/plural";
import { capitalizeFirst, cn } from "@/lib/utils";

import { displayRate } from "@/features/dogs/lib/displayRate";

// Trainings per day → heatmap shade; neutral accent, green is for gains only.
const shade = (count: number) =>
  count >= 3
    ? "bg-accent"
    : count === 2
      ? "bg-accent/60"
      : count === 1
        ? "bg-accent-soft"
        : "bg-default";

/**
 * US-012, compact since US-017: the first week of a month, the last month in
 * one small card named after the month: the count with its change, a strip of
 * days and one line of highlights.
 */
export function MonthlyRecap({ recap }: { recap: MonthlyRecapData }) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const locale = i18n.resolvedLanguage ?? "cs";
  const completed = Math.round(useCountUp(recap.completed));
  const start = parseISO(recap.month);
  const month = new Intl.DateTimeFormat(locale, { month: "long" }).format(
    start,
  );
  const date = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "numeric",
  });
  const days = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "day",
    unitDisplay: "long",
  }).format(recap.activeDays);
  const change = recap.completed - recap.previousCompleted;
  const percent = new Intl.NumberFormat(locale, { style: "percent" });
  const highlights = [
    t(($) => $.monthlyRecap.bestDayValue, {
      date: date.format(parseISO(recap.bestDay)),
    }),
    recap.topExercise &&
      t(($) => $.monthlyRecap.topExerciseValue, {
        name: recap.topExercise.name,
      }),
    recap.successRate !== null &&
      t(($) => $.monthlyRecap.successRateValue, {
        rate: percent.format(displayRate(recap.successRate)),
      }),
  ].filter(Boolean);

  return (
    <article
      aria-labelledby={headingId}
      className="flex w-full flex-col gap-3 rounded-2xl bg-background p-4 shadow-card"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2
          id={headingId}
          className="text-base leading-6 font-semibold tracking-tight"
        >
          {t(($) => $.monthlyRecap.title, { month: capitalizeFirst(month) })}
        </h2>
        <span className="text-sm leading-6 text-muted">
          <span className="font-semibold text-foreground tabular-nums">
            {completed}
          </span>{" "}
          {t(($) => $.monthlyRecap.trainings[pluralForm(recap.completed)], {
            days,
          })}
        </span>
        <Chip
          size="sm"
          color={change > 0 ? "success" : "default"}
          className={cn("ml-auto", change > 0 && "shine")}
        >
          {change > 0 && <ArrowUp className="size-3" aria-hidden="true" />}
          {change < 0 && <ArrowDown className="size-3" aria-hidden="true" />}
          <Chip.Label>
            {change > 0
              ? t(($) => $.monthlyRecap.more, { count: change })
              : change < 0
                ? t(($) => $.monthlyRecap.less, { count: -change })
                : t(($) => $.monthlyRecap.same)}
          </Chip.Label>
        </Chip>
      </div>
      {/* One strip of the month's days, waving in from the left. */}
      <div
        role="img"
        aria-label={t(($) => $.monthlyRecap.calendar, {
          month,
          count: recap.completed,
          days,
        })}
        className="grid auto-cols-fr grid-flow-col grid-rows-2 gap-1 md:grid-rows-1"
      >
        {recap.perDay.map((count, index) => (
          <span
            key={index}
            title={t(($) => $.monthlyRecap.dayTitle, {
              date: date.format(addDays(start, index)),
              count,
            })}
            className={cn(
              "h-4 animate-pop rounded-sm stagger-delay md:h-5",
              shade(count),
            )}
            style={{ "--i": Math.floor(index / 2) } as CSSProperties}
          />
        ))}
      </div>
      {highlights.length > 0 && (
        <p className="text-sm leading-6 text-muted">{highlights.join(" · ")}</p>
      )}
    </article>
  );
}
