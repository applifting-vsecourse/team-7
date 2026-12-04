import { useId } from "react";

import { type AnalyticsPoint, AnalyticsBarChart } from "./AnalyticsBarChart";
import { AnalyticsLineChart } from "./AnalyticsLineChart";

export type ChartType = "bar" | "line";

export type AxisTick = {
  /** Position from 0 (bottom) to 1 (top), on the same scale as the points. */
  ratio: number;
  label: string;
};

// Both charts start their plot 1.5rem from the top (room for the value
// labels) and draw it 7rem tall; the axis and grid line up with that box.
const plotBox = "absolute inset-x-0 top-6 h-28";

/**
 * A titled single-series weekly chart with a Y axis. Decorative for screen
 * readers: the weekly table below holds the numbers.
 */
export function AnalyticsChart({
  title,
  points,
  ticks,
  type,
}: {
  title: string;
  points: AnalyticsPoint[];
  ticks: AxisTick[];
  type: ChartType;
}) {
  const headingId = useId();
  return (
    <figure
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-3 rounded-2xl bg-background p-4 shadow-surface"
    >
      <figcaption id={headingId} className="text-sm leading-6 font-medium">
        {title}
      </figcaption>
      <div aria-hidden="true" className="flex gap-2">
        <div className="relative w-10 shrink-0">
          <div className={plotBox}>
            {ticks.map((tick) => (
              <span
                key={tick.ratio}
                className="absolute right-0 translate-y-1/2 text-xs leading-5 whitespace-nowrap text-muted tabular-nums"
                style={{ bottom: `${tick.ratio * 100}%` }}
              >
                {tick.label}
              </span>
            ))}
          </div>
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto pb-1">
          <div className="relative min-w-fit">
            <div className={plotBox}>
              {ticks.map((tick) => (
                <span
                  key={tick.ratio}
                  className="absolute inset-x-0 border-t border-border"
                  style={{ bottom: `${tick.ratio * 100}%` }}
                />
              ))}
            </div>
            <div className="relative">
              {type === "bar" ? (
                <AnalyticsBarChart points={points} />
              ) : (
                <AnalyticsLineChart points={points} />
              )}
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
}
