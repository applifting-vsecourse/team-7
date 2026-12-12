import { Flag } from "@gravity-ui/icons";
import { Alert } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { ContextLine } from "@/components/ContextLine";
import type {
  DogRef,
  Exercise,
  Goal,
} from "@/entities/discipline/api/disciplinesQueryOptions";
import { LibraryItemDialog } from "@/entities/discipline/components/LibraryItemDialog";
import {
  useCreateExercise,
  useUpdateExercise,
} from "@/entities/discipline/hooks/useLibraryMutations";

import { type DialogState } from "./libraryDialogState";

function useDogNames(dogs: DogRef[]) {
  const { i18n } = useTranslation();
  return new Intl.ListFormat(i18n.resolvedLanguage ?? "cs", {
    type: "conjunction",
  }).format(dogs.map((dog) => dog.name));
}

export function ExerciseDialog({
  goal,
  exercise,
  ...state
}: DialogState & {
  goal: Goal;
  exercise?: Exercise;
}) {
  const { t } = useTranslation();
  const create = useCreateExercise();
  const update = useUpdateExercise();
  const dogNames = useDogNames(goal.dogs);
  // Only new exercises: the dogs that have the goal won't get it on their own.
  const showNotice = !exercise && goal.dogs.length > 0;

  return (
    <LibraryItemDialog
      {...state}
      withSteps
      title={
        exercise
          ? t(($) => $.disciplines.exerciseForm.editTitle)
          : t(($) => $.disciplines.exerciseForm.createTitle)
      }
      context={
        <ContextLine
          icon={
            <Flag className="size-4 shrink-0 text-warning" aria-hidden="true" />
          }
          label={t(($) => $.disciplines.exerciseForm.context)}
          value={goal.name}
        />
      }
      notice={
        showNotice ? (
          <Alert status="accent">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>
                {t(($) => $.disciplines.exerciseForm.noticeTitle)}
              </Alert.Title>
              <Alert.Description>
                {goal.dogs.length === 1
                  ? t(($) => $.disciplines.exerciseForm.noticeDescriptionOne, {
                      dogs: dogNames,
                      goal: goal.name,
                    })
                  : t(($) => $.disciplines.exerciseForm.noticeDescription, {
                      dogs: dogNames,
                      goal: goal.name,
                    })}
              </Alert.Description>
            </Alert.Content>
          </Alert>
        ) : null
      }
      labels={{
        name: t(($) => $.disciplines.exerciseForm.name),
        namePlaceholder: t(($) => $.disciplines.exerciseForm.namePlaceholder),
        text: t(($) => $.disciplines.exerciseForm.text),
        textPlaceholder: t(($) => $.disciplines.exerciseForm.textPlaceholder),
      }}
      submitLabel={
        exercise
          ? t(($) => $.disciplines.save)
          : t(($) => $.disciplines.exerciseForm.submit)
      }
      defaultValues={
        exercise && {
          name: exercise.name,
          text: exercise.procedure ?? "",
          steps: exercise.steps ?? [],
        }
      }
      isPending={create.isPending || update.isPending}
      onSubmit={async (values) => {
        if (exercise) await update.mutateAsync({ id: exercise.id, values });
        else await create.mutateAsync({ goalId: goal.id, values });
        state.onOpenChange(false);
      }}
    />
  );
}
