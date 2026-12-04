import { useState } from "react";
import { ChartColumn, ChartLine } from "@gravity-ui/icons";
import { ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { AnalyticsData } from "@/features/admin/api/adminAnalyticsQueryOptions";
import { formatWeekRange } from "@/features/admin/lib/weekRange";

import { AnalyticsChart, type ChartType } from "./AnalyticsChart";

export function AnalyticsWeeklyCharts({
  weeks,
}: {
  weeks: AnalyticsData["weeks"];
}) {
  const { t, i18n } = useTranslation();
  const [type, setType] = useState<ChartType>("bar");
  const locale = i18n.resolvedLanguage ?? "cs";
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 0,
  });
  // Round the top of the axis up to an even number so its middle tick is whole.
  const maxActive = Math.max(1, ...weeks.map((week) => week.activeUsers));
  const axisMax = maxActive === 1 ? 1 : Math.ceil(maxActive / 2) * 2;
  const activeTicks = [0, axisMax / 2, axisMax]
    .filter((value, index, all) => all.indexOf(value) === index)
    .map((value) => ({ ratio: value / axisMax, label: String(value) }));
  const retentionTicks = [0, 0.5, 1].map((ratio) => ({
    ratio,
    label: percent.format(ratio),
  }));
  const label = (weekStart: string) => formatWeekRange(weekStart, locale);

  return (
    <div className="flex flex-col gap-4">
      <ToggleButtonGroup
        aria-label={t(($) => $.analytics.chartType)}
        selectionMode="single"
        disallowEmptySelection
        size="sm"
        selectedKeys={[type]}
        onSelectionChange={(keys) => {
          const [next] = keys;
          if (next === "bar" || next === "line") setType(next);
        }}
        className="self-start"
      >
        <ToggleButton id="bar">
          <ChartColumn aria-hidden="true" />
          {t(($) => $.analytics.chartBar)}
        </ToggleButton>
        <ToggleButton id="line">
          <ToggleButtonGroup.Separator />
          <ChartLine aria-hidden="true" />
          {t(($) => $.analytics.chartLine)}
        </ToggleButton>
      </ToggleButtonGroup>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <AnalyticsChart
          type={type}
          title={t(($) => $.analytics.chartActiveUsers)}
          ticks={activeTicks}
          points={weeks.map((week) => ({
            key: week.weekStart,
            label: label(week.weekStart),
            ratio: week.activeUsers / axisMax,
            value: String(week.activeUsers),
          }))}
        />
        <AnalyticsChart
          type={type}
          title={t(($) => $.analytics.chartRetention)}
          ticks={retentionTicks}
          points={weeks.map((week) => ({
            key: week.weekStart,
            label: label(week.weekStart),
            ratio: week.retention,
            value:
              week.retention === null
                ? t(($) => $.analytics.chartNoValue)
                : percent.format(week.retention),
          }))}
        />
      </div>
    </div>
  );
}
