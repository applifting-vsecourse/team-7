import { useTranslation } from "react-i18next";

import type { AnalyticsData } from "@/features/admin/api/adminAnalyticsQueryOptions";

import { AnalyticsWeeklyCharts } from "./AnalyticsWeeklyCharts";
import { AnalyticsWeeksTable } from "./AnalyticsWeeksTable";

export function AnalyticsWeeks({
  weeks,
  rate,
}: {
  weeks: AnalyticsData["weeks"];
  /** Formats a ratio, or says it cannot be computed. */
  rate: (value: number | null) => string;
}) {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="analytics-weeks" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2
          id="analytics-weeks"
          className="text-xl leading-7 font-semibold tracking-tight"
        >
          {t(($) => $.analytics.weeks)}
        </h2>
        <p className="text-sm text-muted">{t(($) => $.analytics.weeksHint)}</p>
      </div>
      {weeks.some((week) => week.activeUsers > 0) ? (
        <div className="flex flex-col gap-8">
          <AnalyticsWeeklyCharts weeks={weeks} />
          <AnalyticsWeeksTable weeks={weeks} rate={rate} />
        </div>
      ) : (
        <p className="animate-enter text-sm text-muted">
          {t(($) => $.analytics.emptyWeeks)}
        </p>
      )}
    </section>
  );
}
