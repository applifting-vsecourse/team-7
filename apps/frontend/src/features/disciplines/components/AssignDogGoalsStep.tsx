import { Button, Modal } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { pluralForm } from "@/lib/plural";

import type { DisciplineDetail } from "@/features/disciplines/api/disciplinesQueryOptions";
import { useAssignDogGoals } from "@/features/disciplines/hooks/useAssignDogGoals";
import type { AssignedGoal } from "@/features/disciplines/hooks/useLibraryMutations";
import type { Dog } from "@/features/dogs/api/dogsQueryOptions";
import { DogAvatar } from "@/features/dogs/components/DogAvatar";

import { AssignDogGoalRow } from "./AssignDogGoalRow";
import { AssignDogProgress } from "./AssignDogProgress";
export function AssignDogGoalsStep({
  discipline,
  dog,
  isPending,
  isError,
  onBack,
  onSubmit,
}: {
  discipline: DisciplineDetail;
  dog: Dog;
  isPending: boolean;
  isError: boolean;
  onBack: () => void;
  onSubmit: (goals: AssignedGoal[]) => void;
}) {
  const { t } = useTranslation();
  const {
    selection,
    showRequired,
    picked,
    exerciseCount,
    isAllSelected,
    toggleGoal,
    toggleExercise,
    toggleAll,
    submit,
  } = useAssignDogGoals(discipline.goals, onSubmit);
  return (
    <>
      <Modal.Body className="flex flex-col gap-5">
        <AssignDogProgress step={2} />
        <div className="flex items-center gap-3 self-start rounded-full bg-default py-1.5 pr-4 pl-1.5">
          <DogAvatar dog={dog} />
          <span className="text-sm leading-6 font-medium">{dog.name}</span>
        </div>
        <p className="text-sm leading-6">
          {t(($) => $.disciplines.assignDialog.pickGoals, { dog: dog.name })}
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg leading-7 font-semibold tracking-tight">
            {discipline.name}
          </h3>
          <Button variant="outline" isDisabled={isPending} onPress={toggleAll}>
            {isAllSelected
              ? t(($) => $.disciplines.assignDialog.deselectAll)
              : t(($) => $.disciplines.assignDialog.selectAll)}
          </Button>
        </div>
        <ul className="flex flex-col gap-5">
          {discipline.goals.map((goal) => (
            <AssignDogGoalRow
              key={goal.id}
              goal={goal}
              exerciseIds={selection[goal.id]}
              {...{ isPending, toggleGoal, toggleExercise }}
            />
          ))}
        </ul>
        {showRequired ? (
          <p role="alert" className="text-sm text-danger">
            {t(($) => $.disciplines.assignDialog.goalsRequired)}
          </p>
        ) : isError ? (
          <p role="alert" className="text-sm text-danger">
            {t(($) => $.disciplines.assignDialog.error)}
          </p>
        ) : null}
      </Modal.Body>
      <Modal.Footer className="flex-wrap">
        <Button
          variant="secondary"
          isDisabled={isPending}
          onPress={onBack}
          className="flex-auto sm:flex-none"
        >
          {t(($) => $.disciplines.assignDialog.back)}
        </Button>
        <Button
          isPending={isPending}
          isDisabled={isPending}
          onPress={submit}
          className="flex-auto sm:flex-none"
        >
          {picked.length === 0
            ? t(($) => $.disciplines.assignDialog.submitEmpty)
            : t(($) => $.disciplines.assignDialog.submit, {
                goals: t(
                  ($) => $.disciplines.goalCount[pluralForm(picked.length)],
                  { count: picked.length },
                ),
                exercises: t(
                  ($) => $.disciplines.exerciseCount[pluralForm(exerciseCount)],
                  { count: exerciseCount },
                ),
              })}
        </Button>
      </Modal.Footer>
    </>
  );
}
