import { FileArrowUp, Flag, Plus } from "@gravity-ui/icons";
import { Breadcrumbs, Button, Separator, toast } from "@heroui/react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/app/routes";
import { DeleteDialog } from "@/components/DeleteDialog";
import { EmptyState } from "@/components/EmptyState";
import { PresenceItem } from "@/components/PresenceItem";
import { PresenceList } from "@/components/PresenceList";
import type { DisciplineDetail } from "@/entities/discipline/api/disciplinesQueryOptions";
import { pluralForm } from "@/lib/plural";
import { transitionName } from "@/lib/utils";

import { useDialogState } from "@/features/disciplines/hooks/useDialogState";
import { useDeleteDiscipline } from "@/features/disciplines/hooks/useLibraryMutations";
import { hasHistory } from "@/features/disciplines/lib/hasHistory";

import { AssignDogDialog } from "./AssignDogDialog";
import { DisciplineDialog } from "./DisciplineDialog";
import { DisciplineDogs } from "./DisciplineDogs";
import { GoalCard } from "./GoalCard";
import { GoalDialog } from "./GoalDialog";
import { ItemMenu } from "./ItemMenu";

export function DisciplineContent({
  discipline,
}: {
  discipline: DisciplineDetail;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { dialog, open, onOpenChange } = useDialogState<
    "edit" | "delete" | "addGoal" | "assign"
  >();
  const remove = useDeleteDiscipline();
  const exerciseCount = discipline.goals.reduce(
    (sum, goal) => sum + goal.exercises.length,
    0,
  );

  return (
    <>
      <Breadcrumbs aria-label={t(($) => $.disciplines.breadcrumbs)}>
        <Breadcrumbs.Item href={ROUTES.disciplines}>
          {t(($) => $.navigation.disciplines)}
        </Breadcrumbs.Item>
        <Breadcrumbs.Item>{discipline.name}</Breadcrumbs.Item>
      </Breadcrumbs>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <h1
            id="discipline-heading"
            className="text-3xl leading-9 font-semibold tracking-tight"
          >
            <span
              className="inline-block"
              style={transitionName("discipline", discipline.id)}
            >
              {discipline.name}
            </span>
          </h1>
          {discipline.description ? (
            <p className="text-base leading-7">{discipline.description}</p>
          ) : null}
        </div>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <Button className="w-full lg:w-auto" onPress={() => open("addGoal")}>
            <Plus className="size-4" aria-hidden="true" />
            {t(($) => $.disciplines.addGoal)}
          </Button>
          <div className="flex items-center gap-3">
            {/* A dog trains goals through their exercises, so there is
                nothing to assign until a goal has one. */}
            <Button
              variant="secondary"
              isDisabled={exerciseCount === 0}
              className="flex-1"
              onPress={() => open("assign")}
            >
              <FileArrowUp className="size-4" aria-hidden="true" />
              {t(($) => $.disciplines.assignToDog)}
            </Button>
            <ItemMenu
              size="md"
              label={t(($) => $.disciplines.actions)}
              onEdit={() => open("edit")}
              onDelete={() => {
                remove.reset();
                open("delete");
              }}
            />
          </div>
        </div>
      </div>
      {/* Capped so goal cards keep a readable width and their menus stay
          close to the text on wide screens; the header stays full width. */}
      <div className="flex w-full max-w-6xl flex-col gap-8 lg:flex-row">
        <section
          aria-labelledby="goals-heading"
          className="flex min-w-0 flex-1 flex-col gap-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="goals-heading"
              className="text-xl leading-7 font-semibold tracking-tight"
            >
              {t(($) => $.disciplines.goals)}
            </h2>
            {discipline.goals.length > 0 ? (
              <p className="text-sm leading-6 text-muted">
                {t(($) => $.disciplines.goalsSummary, {
                  goals: t(
                    ($) =>
                      $.disciplines.goalCount[
                        pluralForm(discipline.goals.length)
                      ],
                    { count: discipline.goals.length },
                  ),
                  exercises: t(
                    ($) =>
                      $.disciplines.exerciseCount[pluralForm(exerciseCount)],
                    { count: exerciseCount },
                  ),
                })}
              </p>
            ) : null}
          </div>
          <PresenceList
            empty={
              <EmptyState
                icon={Flag}
                title={t(($) => $.disciplines.goalsEmptyTitle)}
                description={t(($) => $.disciplines.goalsEmptyDescription)}
              />
            }
            className="flex flex-col gap-6"
          >
            {discipline.goals.map((goal) => (
              <PresenceItem key={goal.id}>
                <GoalCard discipline={discipline} goal={goal} />
              </PresenceItem>
            ))}
          </PresenceList>
        </section>
        <Separator orientation="vertical" className="hidden lg:block" />
        <div className="lg:w-64 lg:shrink-0 xl:w-80">
          <DisciplineDogs
            discipline={discipline}
            dogs={discipline.dogs}
            goalTotal={discipline.goals.length}
            exerciseTotal={exerciseCount}
          />
        </div>
      </div>
      <AssignDogDialog
        isOpen={dialog === "assign"}
        onOpenChange={onOpenChange}
        discipline={discipline}
      />
      <GoalDialog
        isOpen={dialog === "addGoal"}
        onOpenChange={onOpenChange}
        discipline={discipline}
      />
      <DisciplineDialog
        isOpen={dialog === "edit"}
        onOpenChange={onOpenChange}
        discipline={discipline}
      />
      <DeleteDialog
        isOpen={dialog === "delete"}
        onOpenChange={onOpenChange}
        title={t(($) => $.disciplines.deleteDialog.disciplineTitle, {
          name: discipline.name,
        })}
        body={t(($) => $.disciplines.deleteDialog.disciplineBody)}
        affectedDogCount={discipline.dogCount}
        isPending={remove.isPending}
        isError={remove.isError}
        errorMessage={
          hasHistory(remove.error)
            ? t(($) => $.disciplines.deleteDialog.hasHistory)
            : undefined
        }
        onConfirm={() =>
          remove.mutate(discipline.id, {
            onSuccess: () => {
              // The detail is gone and the user lands on the list.
              toast.success(
                t(($) => $.disciplines.deletedToast, { name: discipline.name }),
              );
              void navigate({ to: ROUTES.disciplines });
            },
          })
        }
      />
    </>
  );
}
