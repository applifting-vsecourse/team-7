import { useId, type CSSProperties } from "react";
import { Star } from "@gravity-ui/icons";
import { Chip } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

import type { WeeklyStatsData } from "@/features/overview/api/overviewQueryOptions";
import { weeklySatisfactionChange } from "@/features/overview/lib/weeklyStats";

export function WeeklySatisfactionTrend({ data }: { data: WeeklyStatsData }) {
  const { t, i18n } = useTranslation();
  const trendId = useId();
  const locale = i18n.resolvedLanguage ?? "cs";
  const dateFormat = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "numeric",
  });
  const ratingFormat = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const formatDate = (date: string) =>
    dateFormat.format(new Date(`${date}T12:00:00`));
  const trend = weeklySatisfactionChange(data);
  return (
    <figure aria-labelledby={trendId} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <figcaption id={trendId} className="text-sm leading-6 font-medium">
          {t(($) => $.weeklyStats.weeklySatisfaction)}
        </figcaption>
        {trend !== null && (
          <Chip
            className="animate-enter"
            color={trend > 0 ? "success" : "default"}
            size="sm"
            variant="soft"
          >
            <Star width={12} aria-hidden="true" />
            <Chip.Label>
              {new Intl.NumberFormat(locale, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
                signDisplay: "exceptZero",
              }).format(trend)}
            </Chip.Label>
          </Chip>
        )}
      </div>
      {data.satisfactionHistory.length === 0 ? (
        <p className="animate-enter text-xs text-muted">
          {t(($) => $.weeklyStats.emptyHistory)}
        </p>
      ) : (
        // Bars grow in one after another and ease to new values when the
        // dog filter changes; --bar-height matches the bars' h-14.
        <ol className="flex items-end gap-2 [--bar-height:3.5rem]">
          {data.satisfactionHistory.map((week, index) => {
            const isCurrent = week.weekStart === data.weekStart;
            return (
              <li
                key={week.weekStart}
                className="flex min-w-0 flex-1 flex-col items-center gap-1 text-xs leading-5 text-muted"
                style={
                  {
                    "--ratio": Math.min(5, Math.max(0, week.rating)) / 5,
                    "--i": index,
                  } as CSSProperties
                }
              >
                <span
                  className={cn(
                    "bar-label",
                    isCurrent && "font-medium text-accent",
                  )}
                >
                  {ratingFormat.format(week.rating)}
                </span>
                <div
                  aria-hidden="true"
                  className={cn(
                    "h-14 w-6 max-w-full rounded-md bar-fill",
                    isCurrent ? "bg-accent" : "bg-accent-soft",
                  )}
                />
                <time dateTime={week.weekStart} className="whitespace-nowrap">
                  {formatDate(week.weekStart)}
                </time>
              </li>
            );
          })}
        </ol>
      )}
    </figure>
  );
}
