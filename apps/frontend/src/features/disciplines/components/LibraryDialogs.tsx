import type { DogRef, Exercise, Goal } from "../api/disciplinesQueryOptions";
import { ChartLine, Flag } from "@gravity-ui/icons";
import { Alert, toast } from "@heroui/react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";

import { useCatalog } from "../hooks/useCatalog";
import {
  useCreateDiscipline,
  useCreateExercise,
  useCreateGoal,
  useUpdateDiscipline,
  useUpdateExercise,
  useUpdateGoal,
} from "../hooks/useLibraryMutations";
import { ContextLine } from "./ContextLine";
import { LibraryItemDialog } from "./LibraryItemDialog";

type DialogState = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

/** "Nová disciplína" / "Upravit disciplínu". A new discipline opens its detail. */
export function DisciplineDialog({
  discipline,
  ...state
}: DialogState & {
  discipline?: {
    id: string;
    name: string;
    description: string | null;
    category: string | null;
  };
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const create = useCreateDiscipline();
  const update = useUpdateDiscipline();
  const catalog = useCatalog();

  return (
    <LibraryItemDialog
      {...state}
      title={
        discipline
          ? t(($) => $.disciplines.disciplineForm.editTitle)
          : t(($) => $.disciplines.disciplineForm.createTitle)
      }
      description={
        discipline
          ? undefined
          : t(($) => $.disciplines.disciplineForm.description)
      }
      labels={{
        name: t(($) => $.disciplines.disciplineForm.name),
        namePlaceholder: t(($) => $.disciplines.disciplineForm.namePlaceholder),
        text: t(($) => $.disciplines.disciplineForm.text),
        textPlaceholder: t(($) => $.disciplines.disciplineForm.textPlaceholder),
      }}
      categories={catalog.data}
      submitLabel={
        discipline
          ? t(($) => $.disciplines.save)
          : t(($) => $.disciplines.disciplineForm.submit)
      }
      defaultValues={
        discipline && {
          name: discipline.name,
          text: discipline.description ?? "",
          category: discipline.category ?? "",
        }
      }
      isPending={create.isPending || update.isPending}
      onSubmit={async (values) => {
        const saved = discipline
          ? await update.mutateAsync({ id: discipline.id, values })
          : await create.mutateAsync(values);
        state.onOpenChange(false);
        if (!discipline) {
          // The dialog closes and the page changes, so confirm what happened.
          toast.success(
            t(($) => $.disciplines.createdToast, { name: values.name }),
          );
          await navigate({
            to: ROUTES.discipline,
            params: { disciplineId: saved.id },
          });
        }
      }}
    />
  );
}

export function GoalDialog({
  discipline,
  goal,
  ...state
}: DialogState & {
  discipline: { id: string; name: string };
  goal?: Pick<Goal, "id" | "name" | "criterion">;
}) {
  const { t } = useTranslation();
  const create = useCreateGoal();
  const update = useUpdateGoal();

  return (
    <LibraryItemDialog
      {...state}
      title={
        goal
          ? t(($) => $.disciplines.goalForm.editTitle)
          : t(($) => $.disciplines.goalForm.createTitle)
      }
      context={
        <ContextLine
          icon={
            <ChartLine
              className="size-4 shrink-0 text-accent"
              aria-hidden="true"
            />
          }
          label={t(($) => $.disciplines.goalForm.context)}
          value={discipline.name}
        />
      }
      labels={{
        name: t(($) => $.disciplines.goalForm.name),
        namePlaceholder: t(($) => $.disciplines.goalForm.namePlaceholder),
        text: t(($) => $.disciplines.goalForm.text),
        textPlaceholder: t(($) => $.disciplines.goalForm.textPlaceholder),
      }}
      submitLabel={
        goal
          ? t(($) => $.disciplines.save)
          : t(($) => $.disciplines.goalForm.submit)
      }
      defaultValues={goal && { name: goal.name, text: goal.criterion ?? "" }}
      isPending={create.isPending || update.isPending}
      onSubmit={async (values) => {
        if (goal) await update.mutateAsync({ id: goal.id, values });
        else await create.mutateAsync({ disciplineId: discipline.id, values });
        state.onOpenChange(false);
      }}
    />
  );
}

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
