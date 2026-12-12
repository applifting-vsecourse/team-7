import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { QueryFeedback } from "@/components/QueryFeedback";
import { disciplineQueryOptions } from "@/entities/discipline/api/disciplinesQueryOptions";
import {
  dogSelectionQueryOptions,
  type DogProfile,
} from "@/entities/dog/api/dogProfileQueryOptions";

import { useSession } from "@/features/auth/hooks/useSession";
import { useDogDisciplineActions } from "@/features/dogs/hooks/useDogDisciplineActions";
import { groupDogDisciplineGoals } from "@/features/dogs/lib/dogDisciplineGoals";

import { CreateDogDisciplineItemDialog } from "./CreateDogDisciplineItemDialog";
import { DogDisciplineGoals } from "./DogDisciplineGoals";
import { DogDisciplineHeading } from "./DogDisciplineHeading";
import { DogDisciplineStats } from "./DogDisciplineStats";
import { RemoveDogDisciplineItemDialog } from "./RemoveDogDisciplineItemDialog";
export function DogDisciplineView({
  dog,
  disciplineId,
}: {
  dog: DogProfile;
  disciplineId: string;
}) {
  const { t } = useTranslation();
  const { user } = useSession();
  const library = useQuery(disciplineQueryOptions(user?.id, disciplineId));
  const selection = useQuery(
    dogSelectionQueryOptions(user?.id, dog.id, disciplineId),
  );
  const actions = useDogDisciplineActions(dog.id, disciplineId);
  if (!library.data || !selection.data) {
    return (
      <>
        <QueryFeedback query={library} />
        <QueryFeedback query={selection} />
      </>
    );
  }
  const discipline = library.data;
  const dogDiscipline = dog.disciplines.find(
    (item) => item.id === disciplineId,
  );
  const averageRating = dogDiscipline?.averageRating ?? null;
  const lastTrainingByExercise = new Map(
    dogDiscipline?.exerciseTraining.map((item) => [
      item.exerciseId,
      item.lastTrainingAt,
    ]),
  );
  const assignments = selection.data.goals;
  const goals = groupDogDisciplineGoals(discipline.goals, assignments);
  const archived = Boolean(dog.archivedAt);
  return (
    <>
      <DogDisciplineHeading
        dog={dog}
        discipline={discipline}
        archived={archived}
        activeCount={goals.active.length}
        pausedCount={goals.paused.length}
        onRemove={actions.showRemoveDiscipline}
      />
      <DogDisciplineStats
        averageRating={averageRating}
        completed={goals.done.length}
        total={assignments.length}
        exerciseCount={goals.exerciseCount}
      />
      {actions.assignmentError && (
        <p role="alert" className="text-sm text-danger">
          {t(($) => $.disciplines.saveError)}
        </p>
      )}
      <DogDisciplineGoals
        {...{ dog, archived, goals, lastTrainingByExercise, actions }}
      />
      {actions.creating && (
        <CreateDogDisciplineItemDialog
          creating={actions.creating}
          isPending={actions.createPending}
          onClose={actions.cancelCreation}
          onSubmit={actions.submitCreate}
        />
      )}
      {actions.removing && (
        <RemoveDogDisciplineItemDialog
          type={actions.removing.type}
          isPending={actions.removePending}
          isError={actions.removeError}
          onClose={actions.cancelRemoval}
          onConfirm={actions.confirmRemoval}
        />
      )}
    </>
  );
}
