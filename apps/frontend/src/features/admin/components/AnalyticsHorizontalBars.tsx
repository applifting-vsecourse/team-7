import type { CSSProperties } from "react";
export type HorizontalBar = {
  key: string;
  label: string;
  /** Bar length from 0 to 1. */
  ratio: number;
  /** The number next to the bar, e.g. "3 (43 %)". */
  value: string;
};

/** Labelled horizontal bars, in the order given. */
export function AnalyticsHorizontalBars({ rows }: { rows: HorizontalBar[] }) {
  return (
    <dl className="flex flex-col gap-3">
      {rows.map((row, index) => (
        <div
          key={row.key}
          className="grid gap-1 sm:grid-cols-[minmax(8rem,12rem)_1fr] sm:items-center sm:gap-3"
        >
          <dt className="text-sm text-muted">{row.label}</dt>
          <dd className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="h-3 flex-1 rounded-md bg-default"
            >
              <span
                className="block h-full bar-fill-horizontal rounded-md bg-accent"
                style={{ "--ratio": row.ratio, "--i": index } as CSSProperties}
              />
            </span>
            <span className="min-w-20 text-sm font-semibold whitespace-nowrap tabular-nums">
              {row.value}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
