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
import { AnalyticsRevenue } from "./AnalyticsRevenue";
import { AnalyticsSummary } from "./AnalyticsSummary";
import { AnalyticsWeeks } from "./AnalyticsWeeks";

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

  return (
    <div
      className={cn(
        "flex flex-col gap-8 state-dim",
        query.isPlaceholderData && "opacity-60",
      )}
      aria-busy={query.isPlaceholderData}
    >
      <AnalyticsSummary data={data} rate={rate} />
      <AnalyticsRevenue data={data.revenue} rate={rate} />
      <AnalyticsWeeks weeks={data.weeks} rate={rate} />
      <AnalyticsFeatureUsage data={data} />
      <AnalyticsFunnel funnel={data.funnel} />
    </div>
  );
}
