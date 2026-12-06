import { useTranslation } from "react-i18next";

import type { AnalyticsData } from "@/features/admin/api/adminAnalyticsQueryOptions";

export function AnalyticsSummary({
  data,
  rate,
}: {
  data: AnalyticsData;
  /** Formats a ratio, or says it cannot be computed. */
  rate: (value: number | null) => string;
}) {
  const { t } = useTranslation();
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
    <section
      aria-labelledby="analytics-metrics"
      className="flex flex-col gap-4"
    >
      <h2
        id="analytics-metrics"
        className="text-xl leading-7 font-semibold tracking-tight"
      >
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
  );
}
