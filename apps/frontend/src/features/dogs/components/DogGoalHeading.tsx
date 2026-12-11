import { CircleCheck, CirclePause, Flag, Plus } from "@gravity-ui/icons";
import { Button, Chip } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

import type { Goal } from "@/features/disciplines/api/disciplinesQueryOptions";
import type { DogGoalAssignment } from "@/features/dogs/api/dogProfileQueryOptions";
import {
  dogGoalActions,
  dogGoalSummary,
} from "@/features/dogs/lib/dogGoalDetails";
import type { GoalStatus } from "@/features/dogs/schemas/statusSchema";

import { ActionsMenu } from "./ActionsMenu";

type Props = {
  goal: Goal;
  assignment?: DogGoalAssignment;
  dogName: string;
  isPending: boolean;
  onAssignGoal: () => void;
  onStatus: (status: GoalStatus) => void;
  onAddExercise: () => void;
  onRemove: () => void;
  readOnly: boolean;
};

export function DogGoalHeading({
  goal,
  assignment,
  dogName,
  isPending,
  onAssignGoal,
  onStatus,
  onAddExercise,
  onRemove,
  readOnly,
}: Props) {
  const { t } = useTranslation();
  const status = assignment?.status;
  const completed = status === "completed";
  const paused = status === "paused";
  return (
    <div className="flex flex-wrap items-start gap-3">
      {completed ? (
        <CircleCheck
          className="mt-1 size-5 shrink-0 text-success"
          aria-hidden="true"
        />
      ) : paused ? (
        <CirclePause
          className="mt-1 size-5 shrink-0 text-muted"
          aria-hidden="true"
        />
      ) : (
        <Flag
          className={cn(
            "mt-1 size-5 shrink-0",
            assignment ? "text-warning" : "text-muted",
          )}
          aria-hidden="true"
        />
      )}
      {/* min-w-50 (200px) as in Figma: the menu stays beside the text
          until the text would get narrower than that. */}
      <div className="min-w-50 flex-1">
        <h3
          className={cn(
            "text-base leading-6 font-medium tracking-tight",
            !assignment && "text-muted",
          )}
        >
          {goal.name}
        </h3>
        <p className="mt-1 text-sm leading-6 text-muted">
          {dogGoalSummary(goal, assignment, t)}
        </p>
        {completed && (
          <Chip color="success" variant="primary" size="sm" className="mt-1">
            <CircleCheck className="size-3" aria-hidden="true" />
            <Chip.Label>{t(($) => $.dogProfile.done)}</Chip.Label>
          </Chip>
        )}
        {paused && (
          // Figma S2 608:15161: grey "Pozastaveno" chip.
          <Chip size="sm" className="mt-1">
            <CirclePause className="size-3" aria-hidden="true" />
            <Chip.Label>{t(($) => $.status.paused)}</Chip.Label>
          </Chip>
        )}
      </div>
      {!readOnly && (
        <div
          className={cn(
            "flex items-center gap-3",
            // The status chip lives in the text column, so a completed or
            // paused goal only has its menu here and keeps it on the title row.
            status === "in_progress" && "w-full sm:w-auto",
          )}
        >
          {!assignment ? (
            <Button
              variant="outline"
              size="sm"
              isDisabled={isPending}
              onPress={onAssignGoal}
            >
              <Plus className="size-4" aria-hidden="true" />
              {t(($) => $.dogProfile.assignGoal)}
            </Button>
          ) : (
            <>
              {status === "in_progress" && (
                <Button
                  variant="secondary"
                  isDisabled={isPending}
                  onPress={() => onStatus("completed")}
                >
                  <CircleCheck className="size-4" aria-hidden="true" />
                  {t(($) => $.dogProfile.markComplete)}
                </Button>
              )}
              <ActionsMenu
                label={t(($) => $.disciplines.goalActions, {
                  name: goal.name,
                })}
                actions={dogGoalActions(status, dogName, t)}
                isDisabled={isPending}
                onAction={(key) => {
                  if (key === "remove") onRemove();
                  else if (key === "add") onAddExercise();
                  else onStatus(key as GoalStatus);
                }}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
