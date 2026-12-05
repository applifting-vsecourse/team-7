import { useState } from "react";

import {
  type DateRange,
  defaultRange,
  rangeTooLong,
  toPeriod,
} from "@/features/admin/lib/analyticsPeriod";

import { AnalyticsEvents } from "./AnalyticsEvents";
import { AnalyticsMetrics } from "./AnalyticsMetrics";
import { AnalyticsPeriodPicker } from "./AnalyticsPeriodPicker";

export function AnalyticsContent() {
  const [range, setRange] = useState<DateRange>(() => defaultRange());
  // The data keeps the last valid period while the picker shows an invalid one.
  const [period, setPeriod] = useState(() => toPeriod(range));

  return (
    <div className="flex flex-col gap-8">
      <AnalyticsPeriodPicker
        value={range}
        onChange={(next) => {
          setRange(next);
          if (!rangeTooLong(next)) setPeriod(toPeriod(next));
        }}
      />
      <AnalyticsMetrics period={period} />
      <AnalyticsEvents period={period} />
    </div>
  );
}
