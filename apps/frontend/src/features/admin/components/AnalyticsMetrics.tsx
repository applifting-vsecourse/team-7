import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

import {
  adminAnalyticsQueryOptions,
  type AnalyticsPeriod,
} from "@/features/admin/api/adminAnalyticsQueryOptions";

import { AnalyticsFeatureUsage } from "./AnalyticsFeatureUsage";
import { AnalyticsFunnel } from "./AnalyticsFunnel";
import { AnalyticsQueryState } from "./AnalyticsQueryState";
import { AnalyticsWeeklyCharts } from "./AnalyticsWeeklyCharts";
import { AnalyticsWeeksTable } from "./AnalyticsWeeksTable";

const headingClass = "text-xl leading-7 font-semibold tracking-tight";

export function AnalyticsMetrics({ period }: { period: AnalyticsPeriod }) {
  const { t, i18n } = useTranslation();
  const query = useQuery(adminAnalyticsQueryOptions(period));
  if (!query.data) {
    return (
      <AnalyticsQueryState
        isPending={query.isPending}
        isError={query.isError}
        error={t(($) => $.analytics.errorMetrics)}
        onRetry={() => void query.refetch()}
      />
    );
  }
  const data = query.data;
  const percent = new Intl.NumberFormat(i18n.resolvedLanguage ?? "cs", {
    style: "percent",
    maximumFractionDigits: 1,
  });
  const rate = (value: number | null) =>
    value === null
      ? t(($) => $.analytics.notComputable)
      : percent.format(value);
  const metrics = [
    {
      label: t(($) => $.analytics.activeUsers),
      value: String(data.activeUsers),
      hint: t(($) => $.analytics.activeUsersHint),
    },
    {
      label: t(($) => $.analytics.retention),
      value: rate(data.retention),
      hint: t(($) => $.analytics.retentionHint),
    },
    {
      label: t(($) => $.analytics.trialConversion),
      value: rate(data.trialConversion),
      hint: t(($) => $.analytics.trialConversionHint, {
        converted: data.convertedTrials,
        total: data.trials,
      }),
    },
    {
      label: t(($) => $.analytics.cancellations),
      value: String(data.cancellations),
      hint: t(($) => $.analytics.cancellationsHint),
    },
  ];

  return (
    <div
      className={cn(
        "flex flex-col gap-8 state-dim",
        query.isPlaceholderData && "opacity-60",
      )}
      aria-busy={query.isPlaceholderData}
    >
      <section
        aria-labelledby="analytics-metrics"
        className="flex flex-col gap-4"
      >
        <h2 id="analytics-metrics" className={headingClass}>
          {t(($) => $.analytics.metrics)}
        </h2>
        <dl className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.label} className="flex flex-col gap-1">
              <dt className="text-sm leading-6 font-medium text-muted">
                {metric.label}
              </dt>
              <dd className="text-2xl leading-8 font-semibold tracking-tight">
                {metric.value}
              </dd>
              <dd className="text-sm text-muted">{metric.hint}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section
        aria-labelledby="analytics-weeks"
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-1">
          <h2 id="analytics-weeks" className={headingClass}>
            {t(($) => $.analytics.weeks)}
          </h2>
          <p className="text-sm text-muted">
            {t(($) => $.analytics.weeksHint)}
          </p>
        </div>
        {data.weeks.some((week) => week.activeUsers > 0) ? (
          <div className="flex flex-col gap-8">
            <AnalyticsWeeklyCharts weeks={data.weeks} />
            <AnalyticsWeeksTable weeks={data.weeks} rate={rate} />
          </div>
        ) : (
          <p className="animate-enter text-sm text-muted">
            {t(($) => $.analytics.emptyWeeks)}
          </p>
        )}
      </section>
      <AnalyticsFeatureUsage data={data} />
      <AnalyticsFunnel funnel={data.funnel} />
    </div>
  );
}
