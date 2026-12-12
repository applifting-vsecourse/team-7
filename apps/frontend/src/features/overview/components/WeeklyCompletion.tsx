import { ProgressCircle } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { WeeklyStatsData } from "@/features/overview/api/overviewQueryOptions";

export function WeeklyCompletion({ data }: { data: WeeklyStatsData }) {
  const { t } = useTranslation();
  const completedLabel = t(($) => $.weeklyStats.completed, {
    completed: data.completedExercises,
    total: data.plannedExercises,
  });
  const remaining = Math.max(
    0,
    data.plannedExercises - data.completedExercises,
  );
  const remainingLabel =
    remaining === 1
      ? t(($) => $.weeklyStats.remainingOne, { count: remaining })
      : remaining >= 2 && remaining <= 4
        ? t(($) => $.weeklyStats.remainingFew, { count: remaining })
        : t(($) => $.weeklyStats.remaining, { count: remaining });
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <ProgressCircle
          aria-label={completedLabel}
          value={data.completedExercises}
          maxValue={Math.max(1, data.plannedExercises)}
          size="lg"
          className="shrink-0"
        >
          <ProgressCircle.Track>
            <ProgressCircle.TrackCircle />
            <ProgressCircle.FillCircle />
          </ProgressCircle.Track>
        </ProgressCircle>
        <p className="text-sm leading-6 font-medium">{completedLabel}</p>
      </div>
      <p className="text-sm leading-6 text-muted">{remainingLabel}</p>
    </div>
  );
}
