import {
  ChevronRight,
  Circle,
  CircleCheck,
  CirclePause,
  Plus,
} from "@gravity-ui/icons";
import { Button } from "@heroui/react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

import type { Goal } from "@/features/disciplines/api/disciplinesQueryOptions";
import type { DogGoalAssignment } from "@/features/dogs/api/dogProfileQueryOptions";
import { displayedExerciseStatus } from "@/features/dogs/lib/exerciseStatus";
import type { GoalStatus } from "@/features/dogs/schemas/statusSchema";

import { LastTraining } from "./LastTraining";

type Props = {
  dogId: string;
  rowId: string;
  item: Goal["exercises"][number];
  goalStatus: GoalStatus;
  selected?: DogGoalAssignment["exercises"][number];
  lastTraining: string | null;
  isPending: boolean;
  onAssignExercise: (exerciseId: string) => void;
  readOnly: boolean;
};

export function DogGoalExerciseRow({
  dogId,
  rowId,
  item,
  goalStatus,
  selected,
  lastTraining,
  isPending,
  onAssignExercise,
  readOnly,
}: Props) {
  const { t } = useTranslation();
  // Figma S6: state by icon and text, never by colour alone.
  const shown =
    selected && displayedExerciseStatus(goalStatus, selected.status);
  const StatusIcon =
    shown === "paused"
      ? CirclePause
      : shown === "mastered"
        ? CircleCheck
        : Circle;
  const nameId = `${rowId}-${item.id}-name`;
  const metaId = `${rowId}-${item.id}-meta`;
  const content = (
    <>
      <StatusIcon
        className={cn(
          "mt-1 size-4 shrink-0",
          shown === "mastered" ? "text-success" : "text-muted",
        )}
        aria-hidden="true"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          id={nameId}
          className={cn(
            "text-sm leading-6 font-medium",
            (!selected || shown === "paused") && "text-muted",
          )}
        >
          {item.name}
        </span>
        <span id={metaId} className="text-xs leading-5 text-muted">
          {selected ? (
            <>
              {shown === "paused" && `${t(($) => $.status.paused)} · `}
              {shown === "mastered" && `${t(($) => $.status.mastered)} · `}
              <LastTraining date={lastTraining} />
            </>
          ) : (
            t(($) => $.dogProfile.unassigned)
          )}
        </span>
      </span>
    </>
  );
  return (
    <li>
      {selected ? (
        <Link
          to="/dogs/$dogId/exercises/$exerciseId"
          params={{ dogId, exerciseId: item.id }}
          aria-labelledby={nameId}
          aria-describedby={metaId}
          className="flex items-start gap-3 rounded-2xl px-2 py-1 transition-colors outline-none hover:bg-default focus-visible:focus-ring"
        >
          {content}
          <ChevronRight
            className="mt-1 size-4 shrink-0 text-accent"
            aria-hidden="true"
          />
        </Link>
      ) : (
        <div className="flex items-start gap-3 px-2 py-1">
          {content}
          {!readOnly && (
            <Button
              variant="outline"
              size="sm"
              isDisabled={isPending}
              onPress={() => onAssignExercise(item.id)}
            >
              <Plus className="size-4" aria-hidden="true" />
              {t(($) => $.dogProfile.assign)}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
