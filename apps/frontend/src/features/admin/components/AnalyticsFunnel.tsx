import { useTranslation } from "react-i18next";

import type { AnalyticsData } from "@/features/admin/api/adminAnalyticsQueryOptions";

import { AnalyticsHorizontalBars } from "./AnalyticsHorizontalBars";

const steps = [
  "registered",
  "addedDog",
  "scheduledExercise",
  "savedResult",
] as const;

/** How far the users who registered in the period have got so far. */
export function AnalyticsFunnel({
  funnel,
}: {
  funnel: AnalyticsData["funnel"];
}) {
  const { t, i18n } = useTranslation();
  const percent = new Intl.NumberFormat(i18n.resolvedLanguage ?? "cs", {
    style: "percent",
    maximumFractionDigits: 0,
  });

  return (
    <section aria-labelledby="analytics-funnel" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2
          id="analytics-funnel"
          className="text-xl leading-7 font-semibold tracking-tight"
        >
          {t(($) => $.analytics.funnel)}
        </h2>
        <p className="text-sm text-muted">{t(($) => $.analytics.funnelHint)}</p>
      </div>
      {funnel.registered === 0 ? (
        <p className="animate-enter text-sm text-muted">
          {t(($) => $.analytics.funnelEmpty)}
        </p>
      ) : (
        <AnalyticsHorizontalBars
          rows={steps.map((step) => {
            const ratio = funnel[step] / funnel.registered;
            return {
              key: step,
              label: t(($) => $.analytics.funnelSteps[step]),
              ratio,
              value: `${funnel[step]} (${percent.format(ratio)})`,
            };
          })}
        />
      )}
    </section>
  );
}
