import { Button } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { QueryFeedback } from "@/components/QueryFeedback";

import type { useAssignDisciplineDialog } from "@/features/dogs/hooks/useAssignDisciplineDialog";

import { GoalPicker } from "./GoalPicker";

type Props = Pick<
  ReturnType<typeof useAssignDisciplineDialog>,
  "detail" | "selection" | "selectGoals" | "isSaving"
>;

export function AssignDisciplineGoalStep({
  detail,
  selection,
  selectGoals,
  isSaving,
}: Props) {
  const { t } = useTranslation();
  return (
    <>
      <QueryFeedback query={detail} />
      {detail.data && (
        <>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight">
              {detail.data.name}
            </h2>
            <Button
              size="sm"
              variant="outline"
              isDisabled={isSaving}
              onPress={() =>
                selectGoals(
                  detail.data.goals.map((goal) => ({
                    goalId: goal.id,
                    exerciseIds: goal.exercises.map((exercise) => exercise.id),
                  })),
                )
              }
            >
              {t(($) => $.dogProfile.selectAll)}
            </Button>
          </div>
          {detail.data.goals.map((goal) => (
            <GoalPicker
              key={goal.id}
              goal={goal}
              isDisabled={isSaving}
              selection={selection.find((item) => item.goalId === goal.id)}
              onChange={(item) =>
                selectGoals([
                  ...selection.filter((item) => item.goalId !== goal.id),
                  ...(item ? [item] : []),
                ])
              }
            />
          ))}
        </>
      )}
    </>
  );
}
