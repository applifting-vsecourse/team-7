import { Clock, Flame, Star, Target } from "@gravity-ui/icons";
import { useTranslation } from "react-i18next";

import { useCountUp } from "@/hooks/useCountUp";

import type { WeeklyStatsData } from "@/features/overview/api/overviewQueryOptions";

export function WeeklyMetrics({ data }: { data: WeeklyStatsData }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? "cs";
  // The headline numbers count up when the overview opens.
  const streakDays = Math.round(useCountUp(data.streakDays));
  const trainingMinutes = Math.round(useCountUp(data.trainingMinutes));
  const satisfaction = useCountUp(data.satisfaction ?? 0);
  const successRate = useCountUp(data.successRate ?? 0);
  const ratingFormat = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const metrics = [
    {
      label: t(($) => $.weeklyStats.streak),
      icon: Flame,
      color: "text-warning",
      value: t(($) => $.weeklyStats.days, {
        value: new Intl.NumberFormat(locale, {
          style: "unit",
          unit: "day",
          unitDisplay: "long",
        }).format(streakDays),
      }),
    },
    {
      label: t(($) => $.weeklyStats.trainingTime),
      icon: Clock,
      color: "text-accent",
      value: t(($) => $.weeklyStats.duration, {
        hours: Math.floor(trainingMinutes / 60),
        minutes: trainingMinutes % 60,
      }),
    },
    {
      label: t(($) => $.weeklyStats.satisfaction),
      icon: Star,
      color: "text-warning",
      value:
        data.satisfaction === null
          ? t(($) => $.dogProfile.noRating)
          : t(($) => $.weeklyStats.rating, {
              value: ratingFormat.format(satisfaction),
            }),
    },
    {
      label: t(($) => $.weeklyStats.successRate),
      icon: Target,
      color: "text-warning",
      value:
        data.successRate === null
          ? t(($) => $.weeklyStats.noMeasurement)
          : new Intl.NumberFormat(locale, {
              style: "percent",
              maximumFractionDigits: 0,
            }).format(successRate),
    },
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-8 gap-y-4">
      {metrics.map(({ label, icon: Icon, color, value }) => (
        <div key={label} className="flex flex-col gap-1">
          <dt className="flex items-center gap-1 text-xs leading-5 font-medium text-muted">
            <Icon className={`size-4 shrink-0 ${color}`} aria-hidden="true" />
            {label}
          </dt>
          <dd className="text-xl leading-7 font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
