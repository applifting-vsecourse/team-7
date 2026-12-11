import type { ReactNode } from "react";
import { Clock, Star, Target } from "@gravity-ui/icons";
import { parseISO } from "date-fns";
import { useTranslation } from "react-i18next";

import { displayRate } from "@/features/dogs/lib/displayRate";
import { exerciseHistory } from "@/features/dogs/lib/exerciseHistory";
import type { ScheduledEvent } from "@/features/events/api/eventsQueryOptions";

import { DogStat } from "./DogStat";
import { ExerciseHistory } from "./ExerciseHistory";
import { ExerciseTrends } from "./ExerciseTrends";
/**
 * An exercise's statistics, training history and trend charts. Shared by the
 * handler's exercise detail and the read-only shared page (Figma SH4b).
 */
export function ExerciseProgress({
  events,
  today,
  dogName,
  disciplineName,
  exerciseName,
  emptyDescription,
  emptyAction,
  successHint,
}: {
  events: ScheduledEvent[];
  today: Date;
  dogName: string;
  disciplineName: string;
  exerciseName: string;
  emptyDescription: string;
  emptyAction?: ReactNode;
  // How to measure an exercise; only the handler can act on it.
  successHint?: string;
}) {
  const { t, i18n } = useTranslation();
  const stats = exerciseHistory(events, today);
  const dateFormatter = new Intl.DateTimeFormat(i18n.resolvedLanguage ?? "cs", {
    day: "numeric",
    month: "numeric",
  });
  const percent = new Intl.NumberFormat(i18n.resolvedLanguage ?? "cs", {
    style: "percent",
  });
  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:gap-x-10">
        <DogStat
          icon={Star}
          tone="warning"
          value={
            stats.average === null
              ? t(($) => $.dogProfile.noData)
              : t(($) => $.exerciseDetail.ratingValue, {
                  rating: new Intl.NumberFormat(i18n.resolvedLanguage ?? "cs", {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  }).format(stats.average),
                })
          }
          label={t(($) => $.exerciseDetail.averageRating)}
        />
        <DogStat
          icon={Clock}
          value={
            stats.lastTraining
              ? dateFormatter.format(parseISO(stats.lastTraining))
              : t(($) => $.dogProfile.noData)
          }
          label={t(($) => $.exerciseDetail.lastTraining)}
        />
        {/* Figma U1 792:28830 "Stat · Úspěšnost". */}
        <DogStat
          icon={Target}
          tone="success"
          value={
            stats.successRate === null
              ? t(($) => $.dogProfile.noData)
              : percent.format(displayRate(stats.successRate))
          }
          label={t(($) => $.exerciseDetail.averageSuccess)}
        />
      </div>
      <ExerciseHistory
        history={stats.history}
        dogName={dogName}
        disciplineName={disciplineName}
        exerciseName={exerciseName}
        emptyDescription={emptyDescription}
        emptyAction={emptyAction}
      />
      {stats.history.length > 0 && (
        <ExerciseTrends
          completed={stats.completed}
          measured={stats.measured}
          successHint={successHint}
        />
      )}
    </>
  );
}
