import type { CSSProperties } from "react";
import type { AnalyticsPoint } from "./AnalyticsBarChart";

/** Points sit in the middle of equal columns, matching the labels below. */
const x = (index: number, count: number) => ((index + 0.5) / count) * 100;

/**
 * The same weekly data as a line. A week without a value breaks the line
 * instead of dropping it to zero. The line fades in rather than drawing: the
 * draw animation dashes the stroke, and the non-scaling stroke this stretched
 * plot needs would show that dash as gaps.
 */
export function AnalyticsLineChart({ points }: { points: AnalyticsPoint[] }) {
  const count = points.length;
  const segments: string[][] = [[]];
  points.forEach((point, index) => {
    if (point.ratio === null) segments.push([]);
    else segments.at(-1)!.push(`${x(index, count)},${100 - point.ratio * 100}`);
  });

  return (
    <div className="flex min-w-fit flex-col gap-1">
      {/* Room above the top value for its label. */}
      <div
        className="relative mt-6 h-28"
        style={{ minWidth: `${count * 4}rem` }}
      >
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
        >
          {segments
            .filter((segment) => segment.length > 1)
            .map((segment) => (
              <polyline
                key={segment[0]}
                points={segment.join(" ")}
                fill="none"
                vectorEffect="non-scaling-stroke"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                className="animate-fade stroke-accent"
              />
            ))}
        </svg>
        {points.map((point, index) =>
          point.ratio === null ? null : (
            <span
              key={point.key}
              className="absolute flex -translate-x-1/2 translate-y-1/2 flex-col items-center"
              style={
                {
                  left: `${x(index, count)}%`,
                  bottom: `${point.ratio * 100}%`,
                  "--progress": index / Math.max(1, count - 1),
                } as CSSProperties
              }
            >
              <span className="absolute bottom-full mb-1 text-xs leading-5 whitespace-nowrap text-muted">
                {point.value}
              </span>
              <span className="size-2.5 animate-pop rounded-full bg-accent ring-2 ring-background draw-delay" />
            </span>
          ),
        )}
      </div>
      <ol className="flex text-xs leading-5 text-muted">
        {points.map((point) => (
          <li key={point.key} className="min-w-16 flex-1 text-center">
            {point.label}
          </li>
        ))}
      </ol>
    </div>
  );
}
