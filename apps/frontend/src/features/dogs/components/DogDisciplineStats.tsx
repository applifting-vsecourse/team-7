import { CircleCheck, ListUl, Star } from "@gravity-ui/icons";
import { useTranslation } from "react-i18next";

import { DogStat } from "@/entities/dog/components/DogStat";

import { AverageRating } from "./AverageRating";

type Props = {
  averageRating: number | null;
  completed: number;
  total: number;
  exerciseCount: number;
};

export function DogDisciplineStats({
  averageRating,
  completed,
  total,
  exerciseCount,
}: Props) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
      <DogStat
        icon={Star}
        value={
          <AverageRating
            rating={averageRating}
            emptyLabel={t(($) => $.dogProfile.noData)}
          />
        }
        label={t(($) => $.dogProfile.averageRatingPeriod)}
        tone="warning"
      />
      <DogStat
        icon={CircleCheck}
        value={t(($) => $.dogProfile.progress, {
          completed,
          total,
        })}
        label={t(($) => $.dogProfile.completedGoals)}
        tone="success"
      />
      <DogStat
        icon={ListUl}
        value={exerciseCount}
        label={t(($) => $.dogProfile.assignedExercises)}
      />
    </div>
  );
}
