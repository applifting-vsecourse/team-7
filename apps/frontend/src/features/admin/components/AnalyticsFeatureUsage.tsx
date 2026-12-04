import { useTranslation } from "react-i18next";

import type { AnalyticsData } from "@/features/admin/api/adminAnalyticsQueryOptions";

import { AnalyticsHorizontalBars } from "./AnalyticsHorizontalBars";

/** How many of the users who did anything in the period used each feature. */
export function AnalyticsFeatureUsage({ data }: { data: AnalyticsData }) {
  const { t, i18n } = useTranslation();
  const percent = new Intl.NumberFormat(i18n.resolvedLanguage ?? "cs", {
    style: "percent",
    maximumFractionDigits: 0,
  });

  return (
    <section
      aria-labelledby="analytics-features"
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1">
        <h2
          id="analytics-features"
          className="text-xl leading-7 font-semibold tracking-tight"
        >
          {t(($) => $.analytics.featureUsage)}
        </h2>
        <p className="text-sm text-muted">
          {t(($) => $.analytics.featureUsageHint, { total: data.actingUsers })}
        </p>
      </div>
      {data.actingUsers === 0 ? (
        <p className="animate-enter text-sm text-muted">
          {t(($) => $.analytics.featureUsageEmpty)}
        </p>
      ) : (
        <AnalyticsHorizontalBars
          rows={data.features.map((row) => ({
            key: row.feature,
            label: t(($) => $.analytics.features[row.feature]),
            ratio: row.share ?? 0,
            value: `${row.users} (${percent.format(row.share ?? 0)})`,
          }))}
        />
      )}
    </section>
  );
}
