import { CircleCheck, CirclePause, Flag } from "@gravity-ui/icons";
import { Chip } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { ContextLine } from "@/components/ContextLine";

import type { DogExerciseDetail } from "@/features/dogs/api/dogExerciseQueryOptions";
import { dogExerciseActions } from "@/features/dogs/lib/dogExerciseDetail";

import { ActionsMenu } from "./ActionsMenu";

type Props = {
  detail: DogExerciseDetail;
  readOnly: boolean;
  pending: boolean;
  onAction: (key: string) => void;
};

export function DogExerciseHeading({
  detail,
  readOnly,
  pending,
  onAction,
}: Props) {
  const { t } = useTranslation();
  const { exercise } = detail;
  const { goal, status, goalStatus } = exercise;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-4">
        {/* Figma S5 608:26695 "Title + status": the chip wraps under a long name. */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="min-w-0 text-3xl leading-9 font-semibold tracking-tight">
            {exercise.name}
          </h1>
          {status === "mastered" ? (
            <Chip color="success" size="sm">
              <CircleCheck className="size-3" aria-hidden="true" />
              <Chip.Label>{t(($) => $.status.mastered)}</Chip.Label>
            </Chip>
          ) : status === "paused" || goalStatus === "paused" ? (
            // Says why: its own pause, or only its goal's.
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
        {status && !readOnly && (
          <ActionsMenu
            variant="secondary"
            label={t(($) => $.disciplines.exerciseActions, {
              name: exercise.name,
            })}
            actions={dogExerciseActions(detail, t)}
            isDisabled={pending}
            onAction={onAction}
          />
        )}
      </div>
      {/* Same context line as the exercise dialogs: "🏳 Cíl: name". */}
      <ContextLine
        icon={
          <Flag className="size-4 shrink-0 text-warning" aria-hidden="true" />
        }
        label={t(($) => $.disciplines.exerciseForm.context)}
        value={goal.name}
      />
    </div>
  );
}
