import type { ComponentType } from "react";
import { CircleCheck, CirclePause, Flag } from "@gravity-ui/icons";
import { Breadcrumbs, Chip } from "@heroui/react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { ContextLine } from "@/components/ContextLine";
import type { ExerciseProgressProps } from "@/components/events/ExerciseProgressProps";
import { ExerciseSteps } from "@/components/ExerciseSteps";
import type { DogExerciseDetail } from "@/entities/dog/api/dogExerciseQueryOptions";

import type { SharedDog } from "@/features/sharing/api/shareQueryOptions";

import { SharedFooter } from "./SharedFooter";
import { SharedRibbon } from "./SharedRibbon";

/**
 * Figma SH4b: the exercise detail without menu or edits. History tiles open
 * the read-only training dialog; the dog's name leads back to SH4.
 */
export function SharedExerciseView({
  ExerciseProgress,
  token,
  shared,
  detail,
  updatedAt,
}: {
  token: string;
  shared: SharedDog;
  ExerciseProgress: ComponentType<ExerciseProgressProps>;
  detail: DogExerciseDetail;
  updatedAt: number;
}) {
  const { t } = useTranslation();
  const { dog, exercise } = detail;
  const { goal, status, goalStatus } = exercise;
  return (
    <>
      <SharedRibbon token={token} data={shared} />
      <Breadcrumbs
        aria-label={t(($) => $.disciplines.breadcrumbs)}
        className="max-w-full min-w-0 [&_.breadcrumbs__link]:min-w-0 [&_.breadcrumbs__separator]:shrink-0"
      >
        <Breadcrumbs.Item className="min-w-0 shrink">
          <Link
            to="/s/$token"
            params={{ token }}
            className="block max-w-breadcrumb-item truncate"
            title={dog.name}
          >
            {dog.name}
          </Link>
        </Breadcrumbs.Item>
        <Breadcrumbs.Item className="min-w-0 shrink">
          <span
            className="block max-w-breadcrumb-item truncate"
            title={goal.discipline.name}
          >
            {goal.discipline.name}
          </span>
        </Breadcrumbs.Item>
        <Breadcrumbs.Item className="min-w-0 shrink">
          <span
            className="block max-w-breadcrumb-item truncate"
            title={exercise.name}
          >
            {exercise.name}
          </span>
        </Breadcrumbs.Item>
      </Breadcrumbs>
      <div className="flex flex-col gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="min-w-0 text-3xl leading-9 font-semibold tracking-tight">
            {exercise.name}
          </h1>
          {status === "mastered" ? (
            <Chip color="success" size="sm">
              <CircleCheck className="size-3" aria-hidden="true" />
              <Chip.Label>{t(($) => $.status.mastered)}</Chip.Label>
            </Chip>
          ) : status === "paused" || goalStatus === "paused" ? (
            <Chip size="sm">
              <CirclePause className="size-3" aria-hidden="true" />
              <Chip.Label>
                {status === "paused"
                  ? t(($) => $.status.paused)
                  : t(($) => $.status.goalPausedChip)}
              </Chip.Label>
            </Chip>
          ) : null}
        </div>
        <ContextLine
          icon={
            <Flag className="size-4 shrink-0 text-warning" aria-hidden="true" />
          }
          label={t(($) => $.disciplines.exerciseForm.context)}
          value={goal.name}
        />
      </div>
      <p className="text-base leading-7 whitespace-pre-wrap">
        {exercise.procedure || t(($) => $.training.noProcedure)}
      </p>
      <ExerciseSteps steps={exercise.steps} headingLevel="h2" />
      <ExerciseProgress
        events={detail.events}
        today={new Date(updatedAt)}
        dogName={dog.name}
        disciplineName={goal.discipline.name}
        exerciseName={exercise.name}
        emptyDescription={t(($) => $.sharing.historyEmpty)}
      />
      <SharedFooter token={token} preview={shared.viewer.isOwner} />
    </>
  );
}
