import { useId } from "react";
import { Plus } from "@gravity-ui/icons";
import { Button, Separator } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

import type { Goal } from "@/features/disciplines/api/disciplinesQueryOptions";
import type { DogGoalAssignment } from "@/features/dogs/api/dogProfileQueryOptions";
import type { GoalStatus } from "@/features/dogs/schemas/statusSchema";

import { DogGoalExerciseRow } from "./DogGoalExerciseRow";
import { DogGoalHeading } from "./DogGoalHeading";
export function DogGoal({
  dogId,
  dogName,
  goal,
  assignment,
  lastTrainingByExercise,
  isPending,
  onAssignGoal,
  onAssignExercise,
  onStatus,
  onAddExercise,
  onRemove,
  readOnly = false,
}: {
  dogId: string;
  dogName: string;
  goal: Goal;
  assignment?: DogGoalAssignment;
  lastTrainingByExercise: ReadonlyMap<string, string>;
  isPending: boolean;
  onAssignGoal: () => void;
  onAssignExercise: (exerciseId: string) => void;
  onStatus: (status: GoalStatus) => void;
  onAddExercise: () => void;
  onRemove: () => void;
  /** An archived dog's goals open, but nothing can be changed. */
  readOnly?: boolean;
}) {
  const { t } = useTranslation();
  const rowId = useId();
  const completed = assignment?.status === "completed";
  return (
    <>
      <article
        aria-label={goal.name}
        className={cn(
          "flex flex-col gap-3 rounded-2xl p-4",
          !assignment
            ? "border border-dashed border-muted bg-surface"
            : completed
              ? "bg-event-tile-success shadow-surface"
              : "bg-background shadow-surface",
        )}
      >
        <DogGoalHeading
          {...{
            goal,
            assignment,
            dogName,
            isPending,
            onAssignGoal,
            onStatus,
            onAddExercise,
            onRemove,
            readOnly,
          }}
        />
        {assignment && (
          <>
            <Separator />
            {goal.exercises.length === 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted">
                  {t(($) => $.dogProfile.noExercises)}
                </p>
                {!readOnly && (
                  <Button
                    variant="outline"
                    size="sm"
                    data-tour="add-exercise"
                    isDisabled={isPending}
                    onPress={onAddExercise}
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    {t(($) => $.disciplines.addExercise)}
                  </Button>
                )}
              </div>
            )}
            {/* Same layout as ExerciseRow in the discipline library. Rows have
                py-1 so the hover background has room; gap-2 + 2 × py-1 keeps
                the library's 16px rhythm, and -mx-2/px-2 keeps the text on
                the card's content edge. */}
            <ul className="-mx-2 flex flex-col gap-2">
              {goal.exercises.map((item) => (
                <DogGoalExerciseRow
                  key={item.id}
                  dogId={dogId}
                  rowId={rowId}
                  item={item}
                  goalStatus={assignment.status}
                  selected={assignment.exercises.find(
                    (selected) => selected.exerciseId === item.id,
                  )}
                  lastTraining={lastTrainingByExercise.get(item.id) ?? null}
                  isPending={isPending}
                  onAssignExercise={onAssignExercise}
                  readOnly={readOnly}
                />
              ))}
            </ul>
          </>
        )}
      </article>
    </>
  );
}
