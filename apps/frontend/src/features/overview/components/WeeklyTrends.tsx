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
// The current week's column reads as one vertical pill: soft band, rounded at both ends.
const band = "bg-default/50";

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
      <div className="flex flex-1 flex-col gap-4 rounded-2xl bg-background p-4 shadow-card">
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
          <div className="overflow-x-auto">
            {/* Fixed column widths: the table keeps its natural size instead of stretching
                to the card; --bar-height matches the bars' h-14. */}
            <table className="w-auto border-separate border-spacing-0 text-xs leading-5 text-muted [--bar-height:3.5rem]">
              <caption className="sr-only">
                {t(($) => $.overview.trends)}
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="sticky left-0 bg-background">
                    <span className="sr-only">
                      {t(($) => $.weeklyStats.metric)}
                    </span>
                  </th>
                  {weeks.map((week, index) => (
                    <th
                      key={week.key}
                      scope="col"
                      className={cn(
                        "w-24 min-w-24 px-1 pt-2 pb-1 align-bottom font-normal",
                        index === last && cn(band, "rounded-t-2xl"),
                      )}
                    >
                      <span
                        className={cn(
                          "block text-sm font-semibold text-foreground",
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
                  <th
                    scope="col"
                    className="w-20 min-w-20 px-1 pb-1 align-bottom text-sm font-semibold text-foreground"
                  >
                    {t(($) => $.weeklyStats.change)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, rowIndex) => {
                  const latest = row.values[last];
                  const previous = row.values[last - 1];
                  const trend =
                    latest != null && previous != null
                      ? latest - previous
                      : null;
                  const Icon = row.icon;
                  return (
                    <tr key={row.key}>
                      <th
                        scope="row"
                        className="sticky left-0 min-w-28 bg-background py-2 pr-3 text-left text-sm font-medium text-foreground"
                      >
                        {row.label}
                      </th>
                      {row.values.map((value, index) => {
                        const isCurrent = index === last;
                        return (
                          <td
                            key={weeks[index]!.key}
                            className={cn(
                              "px-1 py-2",
                              isCurrent && band,
                              isCurrent &&
                                rowIndex === rows.length - 1 &&
                                "rounded-b-2xl",
                            )}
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
                      <td className="px-1 text-center">
                        {trend !== null && (
                          <Chip
                            className="animate-enter"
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
