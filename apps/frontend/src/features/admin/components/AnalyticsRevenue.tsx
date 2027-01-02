import { useTranslation } from "react-i18next";

import { reasonLabelKeys } from "@/entities/subscription/cancellation";

import type { AnalyticsData } from "@/features/admin/api/adminAnalyticsQueryOptions";

import { AnalyticsHorizontalBars } from "./AnalyticsHorizontalBars";

export function AnalyticsRevenue({
  data,
  rate,
}: {
  data: AnalyticsData["revenue"];
  rate: (value: number | null) => string;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? "cs";
  const money = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "CZK",
    maximumFractionDigits: 0,
  });
  const date = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const peak = Math.max(1, ...data.months.map((item) => item.amountCzk));
  const most = Math.max(1, ...data.reasons.map((item) => item.count));
  return (
    <section
      aria-labelledby="analytics-revenue"
      className="grid gap-8 lg:grid-cols-2"
    >
      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-3">
          <h2
            id="analytics-revenue"
            className="text-xl font-semibold tracking-tight"
          >
            {t(($) => $.analytics.revenue.title)}
          </h2>
          <p className="text-sm text-muted">
            {t(($) => $.analytics.revenue.hint)}
          </p>
          <AnalyticsHorizontalBars
            rows={data.months.map(({ month, amountCzk }) => ({
              key: month,
              label: date.format(new Date(month + "-01")),
              value: money.format(amountCzk),
              ratio: amountCzk / peak,
            }))}
          />
        </div>
        <div className="flex flex-col gap-3">
          <h3 className="text-lg font-semibold tracking-tight">
            {t(($) => $.analytics.revenue.plans)}
          </h3>
          <p className="text-sm text-muted">
            {t(($) => $.analytics.revenue.plansHint)}
          </p>
          <dl className="grid gap-3 sm:grid-cols-2">
            {(["yearly", "monthly"] as const).map((plan) => (
              <div key={plan}>
                <dt className="text-sm text-muted">
                  {t(($) => $.analytics.revenue[plan])}
                </dt>
                <dd className="font-semibold">
                  {data[plan]} ({rate(data[`${plan}Share`])})
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-3">
          <h3 className="text-lg font-semibold tracking-tight">
            {t(($) => $.analytics.revenue.reasons)}
          </h3>
          <AnalyticsHorizontalBars
            rows={data.reasons.map(({ reason, count }) => ({
              key: reason ?? "unknown",
              label: reason
                ? t(($) => $.subscription.cancelReason[reasonLabelKeys[reason]])
                : t(($) => $.analytics.revenue.unknown),
              ratio: count / most,
              value: String(count),
            }))}
          />
        </div>
        <div className="flex flex-col gap-3">
          <h3 className="text-lg font-semibold tracking-tight">
            {t(($) => $.analytics.revenue.shared)}
          </h3>
          <dl className="flex flex-col gap-3">
            {(["opened", "clicked", "registered"] as const).map((key) => (
              <div key={key} className="flex justify-between gap-3">
                <dt className="text-sm text-muted">
                  {t(($) => $.analytics.revenue[key])}
                </dt>
                <dd className="font-semibold tabular-nums">
                  {data.shared[key]}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
