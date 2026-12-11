import { Checkbox, Description } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { czechFrom, pluralForm } from "@/lib/plural";

import type { Goal } from "@/features/disciplines/api/disciplinesQueryOptions";

type Props = {
  goal: Goal;
  exerciseIds: string[] | undefined;
  isPending: boolean;
  toggleGoal: (goal: Goal, isSelected: boolean) => void;
  toggleExercise: (goal: Goal, exerciseId: string, isSelected: boolean) => void;
};

export function AssignDogGoalRow({
  goal,
  exerciseIds,
  isPending,
  toggleGoal,
  toggleExercise,
}: Props) {
  const { t } = useTranslation();
  const total = goal.exercises.length;
  return (
    <li className="flex flex-col gap-2 rounded-3xl bg-surface p-4 shadow-surface">
      <Checkbox
        isSelected={exerciseIds?.length === total}
        isIndeterminate={
          exerciseIds !== undefined && exerciseIds.length < total
        }
        isDisabled={isPending || total === 0}
        onChange={(isSelected) => toggleGoal(goal, isSelected)}
      >
        <Checkbox.Content className="text-base leading-6 font-semibold">
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          {goal.name}
        </Checkbox.Content>
        {total === 0 ? (
          <Description className="pl-7">
            {t(($) => $.disciplines.assignDialog.goalNoExercises)}
          </Description>
        ) : exerciseIds ? (
          <Description className="pl-7">
            {t(
              ($) =>
                $.disciplines.assignDialog.exercisesSelected[pluralForm(total)],
              {
                count: exerciseIds.length,
                total,
                from: czechFrom(total),
              },
            )}
          </Description>
        ) : null}
      </Checkbox>
      {exerciseIds && total > 0 ? (
        <ul className="flex flex-col gap-2 pl-7">
          {goal.exercises.map((exercise) => (
            <li key={exercise.id}>
              <Checkbox
                isSelected={exerciseIds.includes(exercise.id)}
                isDisabled={isPending}
                onChange={(isSelected) =>
                  toggleExercise(goal, exercise.id, isSelected)
                }
              >
                <Checkbox.Content className="text-sm leading-6 font-medium">
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                  {exercise.name}
                </Checkbox.Content>
              </Checkbox>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}
