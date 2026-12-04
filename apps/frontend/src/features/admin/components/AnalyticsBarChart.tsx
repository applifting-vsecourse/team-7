import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

export type AnalyticsPoint = {
  key: string;
  /** Axis label under the bar or point. */
  label: string;
  /** Height from 0 to 1; null leaves the week empty. */
  ratio: number | null;
  /** Value shown above the mark; the weekly table carries the same data. */
  value: string;
};

/** Weekly bars in the overview's style (WeeklySuccessRate). */
export function AnalyticsBarChart({ points }: { points: AnalyticsPoint[] }) {
  return (
    <ol className="flex min-w-fit items-end gap-2 [--bar-height:7rem]">
      {points.map((point, index) => (
        <li
          key={point.key}
          className="flex min-w-16 flex-1 flex-col items-center gap-1 text-xs leading-5 text-muted"
          style={{ "--ratio": point.ratio ?? 0, "--i": index } as CSSProperties}
        >
          <span className="bar-label whitespace-nowrap">{point.value}</span>
          <div
            className={cn(
              "flex h-28 w-6 max-w-full items-end",
              point.ratio === null && "justify-center",
            )}
          >
            <div
              className={cn(
                "w-full rounded-md",
                point.ratio === null
                  ? "h-1 bg-default"
                  : "h-28 bg-accent bar-fill",
              )}
            />
          </div>
          <span className="text-center">{point.label}</span>
        </li>
      ))}
    </ol>
  );
}
