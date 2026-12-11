import { useId } from "react";
import { ChartLine } from "@gravity-ui/icons";
import { Separator } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { WeeklyStatsData } from "@/features/overview/api/overviewQueryOptions";

import { LockedWeeklyTrends } from "./LockedWeeklyTrends";
import { WeeklyCompletion } from "./WeeklyCompletion";
import { WeeklyMetrics } from "./WeeklyMetrics";
import { WeeklySatisfactionTrend } from "./WeeklySatisfactionTrend";
import { WeeklySuccessRate } from "./WeeklySuccessRate";
export function WeeklyStats({ data }: { data: WeeklyStatsData }) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const locale = i18n.resolvedLanguage ?? "cs";
  const dateFormat = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "numeric",
  });
  const formatDate = (date: string) =>
    dateFormat.format(new Date(`${date}T12:00:00`));
  return (
    <section
      aria-labelledby={headingId}
      className="flex w-full max-w-xl min-w-weekly-stats-min flex-col items-start gap-4 self-stretch md:w-auto md:flex-1 md:shrink-0 md:self-auto"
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

      <div className="flex w-full flex-col gap-4 rounded-2xl bg-background p-4 shadow-surface">
        <WeeklyCompletion data={data} />
        <div className="flex h-3 items-center">
          <Separator variant="secondary" />
        </div>
        <WeeklyMetrics data={data} />
        <div className="flex h-3 items-center">
          <Separator variant="secondary" />
        </div>
        {data.trendsLocked ? (
          <LockedWeeklyTrends />
        ) : (
          <>
            <WeeklySatisfactionTrend data={data} />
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
