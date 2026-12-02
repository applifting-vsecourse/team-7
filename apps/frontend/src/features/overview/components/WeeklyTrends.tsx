import { type CSSProperties, useId } from "react";
import type { WeeklyStatsData } from "../api/overviewQueryOptions";
import { ChartLine, Star, Target } from "@gravity-ui/icons";
import { Chip } from "@heroui/react";
import { addDays, addWeeks, format, parseISO } from "date-fns";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

import { LockedFeature } from "@/features/subscription/components/LockedFeature";

const WEEKS = 6;
const last = WEEKS - 1;
// Columns by the card's width (container query), each at least ~7rem so the
// labels and date ranges never wrap or crowd; the oldest weeks drop out first.
const visible = [
  "hidden @2xl:table-cell",
  "hidden @xl:table-cell",
  "hidden @md:table-cell",
  "",
  "",
  "",
];

/**
 * US-019: satisfaction, success and plan completion as one table of weeks x metrics, on the
 * statistics tab, so this week's card only shows progress.
 */
export function WeeklyTrends({ data }: { data: WeeklyStatsData }) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const locale = i18n.resolvedLanguage ?? "cs";
  const number = (options: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(locale, options);
  const rating = number({ minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const percent = number({ style: "percent", maximumFractionDigits: 0 });
  const range = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "numeric",
  });
  const weeks = Array.from({ length: WEEKS }, (_, index) => {
    const monday = addWeeks(parseISO(data.weekStart), index - last);
    return {
      key: format(monday, "yyyy-MM-dd"),
      range: range.formatRange(monday, addDays(monday, 6)),
    };
  });
  const weekLabel = (index: number) =>
    index === last
      ? t(($) => $.weeklyStats.thisWeek)
      : index === last - 1
        ? t(($) => $.weeklyStats.lastWeek)
        : t(($) => $.weeklyStats.weeksAgo, { count: last - index });
  const byWeek = <T,>(
    history: T[],
    current: number | null,
    pick: (week: T) => [string, number | null],
  ) => {
    const map = new Map(history.map(pick));
    return weeks.map(({ key }, index) =>
      index === last ? current : (map.get(key) ?? null),
    );
  };
  const percentTrend = number({
    style: "percent",
    maximumFractionDigits: 0,
    signDisplay: "exceptZero",
  });
  const rows = [
    {
      key: "satisfaction",
      label: t(($) => $.weeklyStats.rowSatisfaction),
      icon: Star,
      max: 5,
      format: (value: number) => rating.format(value),
      trendFormat: number({
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
        signDisplay: "exceptZero",
      }),
      values: byWeek(data.satisfactionHistory, data.satisfaction, (week) => [
        week.weekStart,
        week.rating,
      ]),
    },
    {
      key: "success",
      label: t(($) => $.weeklyStats.rowSuccess),
      icon: Target,
      max: 1,
      format: (value: number) => percent.format(value),
      trendFormat: percentTrend,
      values: byWeek(data.successHistory, data.successRate, (week) => [
        week.weekStart,
        week.successRate,
      ]),
    },
    {
      key: "plan",
      label: t(($) => $.weeklyStats.rowPlan),
      icon: Target,
      max: 1,
      format: (value: number) => percent.format(value),
      trendFormat: percentTrend,
      values: byWeek(
        data.planHistory,
        data.plannedExercises
          ? data.completedExercises / data.plannedExercises
          : null,
        (week) => [week.weekStart, week.rate],
      ),
    },
  ];

  return (
    <section
      aria-labelledby={headingId}
      className="flex h-full w-full min-w-0 flex-col gap-3"
    >
      <h2
        id={headingId}
        className="flex items-center gap-2 text-xl leading-7 font-semibold tracking-tight"
      >
        <ChartLine className="size-5 shrink-0 text-accent" aria-hidden="true" />
        {t(($) => $.overview.trends)}
      </h2>
      <div className="@container flex flex-1 flex-col gap-4 rounded-2xl bg-background p-3 shadow-card sm:p-4">
        {data.trendsLocked ? (
          <div className="relative min-h-64 overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none flex flex-col gap-6 opacity-35 blur-sm select-none"
            >
              {["satisfaction", "success", "plan"].map((kind) => (
                <div key={kind} className="flex flex-col gap-3">
                  <p className="text-sm font-medium">
                    {kind === "success"
                      ? t(($) => $.limits.weeklySuccess)
                      : kind === "plan"
                        ? t(($) => $.weeklyStats.weeklyPlanRate)
                        : t(($) => $.weeklyStats.weeklySatisfaction)}
                  </p>
                  <div className="flex h-20 items-end justify-around gap-3">
                    {/* Static sample bars (40–75 % of h-20); Free never gets real trends. */}
                    {["h-8", "h-9", "h-12", "h-11", "h-13", "h-15"].map(
                      (height, i) => (
                        <div
                          key={i}
                          className={cn(
                            "w-6 rounded-md bg-accent-soft",
                            height,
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
          // Never scrolls or wraps: each metric's name and change sit on their own
          // line above its bars, and narrower cards show fewer (most recent) weeks.
          // --bar-height matches the bars' h-14.
          <table className="w-full border-separate border-spacing-0 text-xs leading-5 text-muted [--bar-height:3.5rem]">
            <caption className="sr-only">{t(($) => $.overview.trends)}</caption>
            <thead>
              <tr>
                {weeks.map((week, index) => (
                  <th
                    key={week.key}
                    scope="col"
                    className={cn("px-0.5 pb-1 font-normal", visible[index])}
                  >
                    <span
                      className={cn(
                        "block text-xs font-semibold whitespace-nowrap text-foreground @md:text-sm",
                        index === last && "text-accent",
                      )}
                    >
                      {weekLabel(index)}
                    </span>
                    <span className="block whitespace-nowrap">
                      {week.range}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            {rows.map((row) => {
              const latest = row.values[last];
              const previous = row.values[last - 1];
              const trend =
                latest != null && previous != null ? latest - previous : null;
              const Icon = row.icon;
              return (
                <tbody key={row.key}>
                  <tr>
                    <th
                      scope="rowgroup"
                      colSpan={WEEKS}
                      className="pt-4 font-normal"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-left text-sm leading-6 font-medium text-foreground">
                          {row.label}
                        </span>
                        {!!trend && (
                          <Chip
                            className="shrink-0 animate-enter"
                            color={trend > 0 ? "success" : "default"}
                            size="sm"
                            variant="soft"
                          >
                            <Icon width={12} aria-hidden="true" />
                            <Chip.Label>
                              {row.trendFormat.format(trend)}
                            </Chip.Label>
                          </Chip>
                        )}
                      </span>
                    </th>
                  </tr>
                  <tr>
                    {row.values.map((value, index) => {
                      const isCurrent = index === last;
                      return (
                        <td
                          key={weeks[index]!.key}
                          className={cn("px-0.5 pt-1", visible[index])}
                        >
                          {/* Bars grow in one after another and ease to new values. */}
                          <div
                            className="flex flex-col items-center gap-1"
                            style={
                              {
                                "--ratio":
                                  value === null
                                    ? 0
                                    : Math.min(row.max, Math.max(0, value)) /
                                      row.max,
                                "--i": index,
                              } as CSSProperties
                            }
                          >
                            <span
                              className={cn(
                                "bar-label whitespace-nowrap",
                                isCurrent &&
                                  value !== null &&
                                  "font-medium text-accent",
                              )}
                            >
                              {value === null
                                ? t(($) => $.weeklyStats.noMeasurement)
                                : row.format(value)}
                            </span>
                            <div
                              aria-hidden="true"
                              className="flex h-14 w-10 items-end"
                            >
                              <div
                                className={cn(
                                  "w-full rounded-md",
                                  value === null
                                    ? "h-1 bg-default"
                                    : cn(
                                        "h-14 bar-fill",
                                        isCurrent
                                          ? "bg-accent"
                                          : "bg-accent-soft",
                                      ),
                                )}
                              />
                            </div>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              );
            })}
          </table>
        )}
      </div>
    </section>
  );
}
