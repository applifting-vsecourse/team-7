import { Fragment } from "react";
import { Separator } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { useScheduleExerciseDialog } from "@/features/events/hooks/useScheduleExerciseDialog";

import { RepeatFields } from "./RepeatFields";
import { ScheduleFields } from "./ScheduleFields";

type Props = Pick<
  ReturnType<typeof useScheduleExerciseDialog>,
  | "lesson"
  | "lessonControl"
  | "exerciseControl"
  | "selectedExercises"
  | "savingLesson"
  | "savingExercises"
  | "today"
>;

export function PlanningTimeStep({
  lesson,
  lessonControl,
  exerciseControl,
  selectedExercises,
  savingLesson,
  savingExercises,
  today,
}: Props) {
  const { t } = useTranslation();
  if (lesson) {
    return (
      // Figma L3: the lesson's row, laid out like a training's times.
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <h3 className="min-w-0 text-lg leading-7 font-medium tracking-tight wrap-break-word sm:w-50 sm:shrink-0">
          {t(($) => $.lesson.title)}
        </h3>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <ScheduleFields
            control={lessonControl}
            index={0}
            isDisabled={savingLesson}
            minDate={today}
          />
          <RepeatFields
            control={lessonControl}
            index={0}
            isDisabled={savingLesson}
          />
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col">
      {selectedExercises.map((item, index) => (
        <Fragment key={item.id}>
          {index > 0 && <Separator className="my-6" />}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <div className="min-w-0 sm:w-50 sm:shrink-0">
              {/* One step above the field labels (text-sm), so
                  each exercise reads as the heading of its fields. */}
              <h3 className="text-lg leading-7 font-medium tracking-tight">
                {item.name}
              </h3>
              <p className="text-sm leading-6">
                {item.disciplineName} · {item.goalName}
              </p>
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <ScheduleFields
                control={exerciseControl}
                index={index}
                isDisabled={savingExercises}
                minDate={today}
              />
              <RepeatFields
                control={exerciseControl}
                index={index}
                isDisabled={savingExercises}
              />
            </div>
          </div>
        </Fragment>
      ))}
    </div>
  );
}
