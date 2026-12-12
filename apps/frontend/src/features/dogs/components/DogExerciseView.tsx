import { type ComponentType, useState, type ReactNode } from "react";
import { Plus } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { ExerciseProgressProps } from "@/components/events/ExerciseProgressProps";
import { ExerciseSteps } from "@/components/ExerciseSteps";
import type { DogExerciseDetail } from "@/entities/dog/api/dogExerciseQueryOptions";
import { isPlannable } from "@/entities/dog/lib/exerciseStatus";

import { useDogExerciseActions } from "@/features/dogs/hooks/useDogExerciseActions";
import { exerciseSchedulingHint } from "@/features/dogs/lib/dogExerciseDetail";

import { DogExerciseBreadcrumbs } from "./DogExerciseBreadcrumbs";
import { DogExerciseHeading } from "./DogExerciseHeading";

type Props = {
  ExerciseProgress: ComponentType<ExerciseProgressProps>;
  detail: DogExerciseDetail;
  // When the data was fetched: the 30-day window moves with each refetch.
  updatedAt: number;
  renderSchedule: (date: Date, close: () => void) => ReactNode;
};

export function DogExerciseView({
  ExerciseProgress,
  detail,
  updatedAt,
  renderSchedule,
}: Props) {
  const { t } = useTranslation();
  const today = new Date(updatedAt);
  const [scheduling, setScheduling] = useState(false);
  const { dog, exercise } = detail;
  const { goal, status, goalStatus } = exercise;
  const readOnly = Boolean(dog.archivedAt);
  const { onAction, pending, removeError } = useDogExerciseActions(detail);
  return (
    <>
      <DogExerciseBreadcrumbs {...detail} />
      <DogExerciseHeading {...{ detail, readOnly, pending, onAction }} />
      <p className="text-base leading-7 whitespace-pre-wrap">
        {exercise.procedure || t(($) => $.training.noProcedure)}
      </p>
      <ExerciseSteps steps={exercise.steps} headingLevel="h2" />
      {removeError && (
        <p role="alert" className="text-sm text-danger">
          {t(($) => $.disciplines.saveError)}
        </p>
      )}
      <ExerciseProgress
        events={detail.events}
        today={today}
        dogName={dog.name}
        disciplineName={goal.discipline.name}
        exerciseName={exercise.name}
        emptyDescription={
          (exercise.assigned && exerciseSchedulingHint(exercise, t)) ||
          t(($) => $.exerciseDetail.emptyDescription)
        }
        emptyAction={
          !readOnly &&
          status &&
          goalStatus &&
          isPlannable(goalStatus, status) ? (
            <Button onPress={() => setScheduling(true)}>
              <Plus className="size-4" aria-hidden="true" />
              {t(($) => $.calendar.scheduleExercise)}
            </Button>
          ) : undefined
        }
        successHint={t(($) => $.exerciseDetail.successChartHint)}
      />
      {scheduling && renderSchedule(today, () => setScheduling(false))}
    </>
  );
}
