import { type CSSProperties, useId } from "react";
import type { MonthlyRecapData } from "../api/overviewQueryOptions";
import { ArrowDown, ArrowUp } from "@gravity-ui/icons";
import { Chip, Separator } from "@heroui/react";
import { addDays, parseISO } from "date-fns";
import { useTranslation } from "react-i18next";

import { useCountUp } from "@/hooks/useCountUp";
import { pluralForm } from "@/lib/plural";
import { capitalizeFirst, cn } from "@/lib/utils";

import { displayRate } from "@/features/dogs/lib/displayRate";

// Trainings per day → heatmap shade; neutral accent, green is for gains only.
const shade = (count: number) =>
  count >= 3
    ? "bg-accent font-semibold text-accent-foreground"
    : count === 2
      ? "bg-accent/60 text-accent-foreground"
      : count === 1
        ? "bg-accent-soft text-foreground"
        : "bg-default text-muted";

/** US-012: the first week of a month, the last month in numbers. */
export function MonthlyRecap({ recap }: { recap: MonthlyRecapData }) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const locale = i18n.resolvedLanguage ?? "cs";
  const completed = Math.round(useCountUp(recap.completed));
  const start = parseISO(recap.month);
  const month = new Intl.DateTimeFormat(locale, { month: "long" }).format(
    start,
  );
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
  const date = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "numeric",
  });
  const days = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "day",
    unitDisplay: "long",
  }).format(recap.activeDays);
  // Monday-first grid: empty cells before the 1st.
  const offset = (start.getDay() + 6) % 7;
  const change = recap.completed - recap.previousCompleted;
  const percent = new Intl.NumberFormat(locale, { style: "percent" });

  return (
    <article
      aria-labelledby={headingId}
      className="flex flex-col gap-5 rounded-2xl p-4 shadow-card highlight-surface md:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id={headingId}
          className="text-xl leading-7 font-semibold tracking-tight"
        >
          {t(($) => $.monthlyRecap.title, { month: capitalizeFirst(month) })}
        </h2>
        <Chip color="accent" size="sm">
          <Chip.Label>{t(($) => $.monthlyRecap.new)}</Chip.Label>
        </Chip>
      </div>
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
        <span className="text-4xl leading-none font-semibold tracking-tight tabular-nums">
          {completed}
        </span>
        <span className="text-sm leading-6 text-muted">
          {t(($) => $.monthlyRecap.trainings[pluralForm(recap.completed)], {
            days,
          })}
        </span>
        <Chip
          size="sm"
          color={change > 0 ? "success" : "default"}
          className={cn(change > 0 && "shine")}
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
      <div className="flex max-w-md flex-col gap-2">
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted">
          {Array.from({ length: 7 }, (_, index) => (
            <span key={index} aria-hidden="true">
              {weekday.format(addDays(parseISO("2026-11-30"), index))}
            </span>
          ))}
        </div>
        <div
          role="img"
          aria-label={t(($) => $.monthlyRecap.calendar, {
            month,
            count: recap.completed,
            days,
          })}
          className="grid grid-cols-7 gap-1"
        >
          {Array.from({ length: offset }, (_, index) => (
            <span key={`empty-${index}`} />
          ))}
          {recap.perDay.map((count, index) => {
            const cell = index + offset;
            return (
              <span
                key={index}
                title={t(($) => $.monthlyRecap.dayTitle, {
                  date: date.format(addDays(start, index)),
                  count,
                })}
                className={cn(
                  "flex aspect-square animate-pop items-center justify-center rounded-md text-xs stagger-delay",
                  shade(count),
                )}
                // A diagonal wave from the top-left corner.
                style={
                  { "--i": Math.floor(cell / 7) + (cell % 7) } as CSSProperties
                }
              >
                {index + 1}
              </span>
            );
          })}
        </div>
        <div
          aria-hidden="true"
          className="flex items-center justify-end gap-1 text-xs text-muted"
        >
          {t(($) => $.monthlyRecap.legendLess)}
          {[0, 1, 2, 3].map((count) => (
            <span
              key={count}
              className={cn("size-3 rounded-sm", shade(count))}
            />
          ))}
          {t(($) => $.monthlyRecap.legendMore)}
        </div>
      </div>
      <Separator />
      <dl className="grid grid-cols-3 gap-4">
        <div className="flex flex-col gap-1">
          <dt className="text-sm leading-6 text-muted">
            {t(($) => $.monthlyRecap.bestDay)}
          </dt>
          <dd className="text-lg leading-7 font-semibold tracking-tight">
            {date.format(parseISO(recap.bestDay))}
          </dd>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <dt className="text-sm leading-6 text-muted">
            {t(($) => $.monthlyRecap.topExercise)}
          </dt>
          <dd className="line-clamp-2 text-lg leading-7 font-semibold tracking-tight">
            {recap.topExercise?.name ?? "—"}
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-sm leading-6 text-muted">
            {t(($) => $.monthlyRecap.successRate)}
          </dt>
          <dd className="text-lg leading-7 font-semibold tracking-tight">
            {recap.successRate === null
              ? "—"
              : percent.format(displayRate(recap.successRate))}
          </dd>
        </div>
      </dl>
    </article>
  );
}
