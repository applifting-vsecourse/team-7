import { type CSSProperties, useId } from "react";
import type { WeeklyStatsData } from "../api/overviewQueryOptions";
import { ChartLine, Star } from "@gravity-ui/icons";
import { Chip, Separator } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

import { LockedFeature } from "@/features/subscription/components/LockedFeature";

import { WeeklyPlanRate, WeeklySuccessRate } from "./WeeklySuccessRate";

/**
 * US-019: satisfaction, success and plan completion week by week, on the statistics tab, so
 * this week's card only shows progress.
 */
export function WeeklyTrends({ data }: { data: WeeklyStatsData }) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const trendId = useId();
  const locale = i18n.resolvedLanguage ?? "cs";
  const ratingFormat = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const dateFormat = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "numeric",
  });
  const formatDate = (date: string) =>
    dateFormat.format(new Date(`${date}T12:00:00`));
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
          <>
            <figure aria-labelledby={trendId} className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <figcaption
                  id={trendId}
                  className="text-sm leading-6 font-medium"
                >
                  {t(($) => $.weeklyStats.weeklySatisfaction)}
                </figcaption>
                {trend !== null && trend !== 0 && (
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
            <div className="flex h-3 items-center">
              <Separator variant="secondary" />
            </div>
            <WeeklyPlanRate data={data} />
          </>
        )}
      </div>
    </section>
  );
}
