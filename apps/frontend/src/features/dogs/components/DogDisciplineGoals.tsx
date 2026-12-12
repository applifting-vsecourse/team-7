import { Plus } from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { DoneSection } from "@/components/DoneSection";
import type { Goal } from "@/entities/discipline/api/disciplinesQueryOptions";
import type { DogProfile } from "@/entities/dog/api/dogProfileQueryOptions";

import type { useDogDisciplineActions } from "@/features/dogs/hooks/useDogDisciplineActions";
import type { groupDogDisciplineGoals } from "@/features/dogs/lib/dogDisciplineGoals";

import { DogGoal } from "./DogGoal";

type Props = {
  dog: DogProfile;
  archived: boolean;
  goals: ReturnType<typeof groupDogDisciplineGoals>;
  lastTrainingByExercise: ReadonlyMap<string, string>;
  actions: Pick<
    ReturnType<typeof useDogDisciplineActions>,
    | "assignmentPending"
    | "showCreateGoal"
    | "showCreateExercise"
    | "showRemoveGoal"
    | "assignGoal"
    | "assignExercise"
    | "updateGoalStatus"
  >;
};

export function DogDisciplineGoals({
  dog,
  archived,
  goals,
  lastTrainingByExercise,
  actions,
}: Props) {
  const { t } = useTranslation();
  const { active, paused, unassigned, done, assignmentsByGoal } = goals;
  const goalCard = (goal: Goal) => (
    <DogGoal
      key={goal.id}
      readOnly={archived}
      dogId={dog.id}
      dogName={dog.name}
      goal={goal}
      assignment={assignmentsByGoal.get(goal.id)}
      lastTrainingByExercise={lastTrainingByExercise}
      isPending={actions.assignmentPending}
      onAssignGoal={() => actions.assignGoal(goal.id)}
      onAssignExercise={(exerciseId) =>
        actions.assignExercise(goal.id, exerciseId)
      }
      onStatus={(status) => actions.updateGoalStatus(goal, status)}
      onAddExercise={() => actions.showCreateExercise(goal.id)}
      onRemove={() => actions.showRemoveGoal(goal.id)}
    />
  );
  return (
    <>
      <section
        className="flex w-full max-w-200 flex-col gap-4"
        aria-labelledby="dog-goals-heading"
      >
        <div className="flex items-center justify-between gap-3">
          <h2
            id="dog-goals-heading"
            className="text-2xl leading-8 font-semibold tracking-tight"
          >
            {t(($) => $.disciplines.goals)}
          </h2>
          {!archived && (
            <Button
              variant="outline"
              data-tour="add-goal"
              onPress={actions.showCreateGoal}
            >
              <Plus className="size-4" aria-hidden="true" />
              {t(($) => $.disciplines.addGoal)}
            </Button>
          )}
        </div>
        {active.length ? (
          active.map(goalCard)
        ) : (
          <p className="text-sm text-muted">
            {paused.length
              ? t(($) => $.status.noActiveGoals)
              : t(($) => $.dogProfile.noActiveGoals)}
          </p>
        )}
      </section>
      {paused.length > 0 && (
        // Figma S2 608:22356: collapsible group between goals and unassigned.
        <div className="w-full max-w-200">
          <DoneSection
            title={t(($) => $.status.pausedGoals, { count: paused.length })}
          >
            <div className="flex flex-col gap-4">{paused.map(goalCard)}</div>
          </DoneSection>
        </div>
      )}
      {unassigned.length > 0 && !archived && (
        <div className="w-full max-w-200">
          <DoneSection
            title={t(($) => $.dogProfile.unassignedGoals, {
              count: unassigned.length,
            })}
          >
            <div className="flex flex-col gap-3">
              <p className="text-sm leading-6 text-muted">
                {t(($) => $.dogProfile.unassignedGoalsDescription, {
                  name: dog.name,
                })}
              </p>
              {unassigned.map(goalCard)}
            </div>
          </DoneSection>
        </div>
      )}
      {done.length > 0 && (
        <div className="w-full max-w-200">
          <DoneSection
            title={t(($) => $.dogProfile.doneGoals, { count: done.length })}
          >
            <div className="flex flex-col gap-4">{done.map(goalCard)}</div>
          </DoneSection>
        </div>
      )}
    </>
  );
}
