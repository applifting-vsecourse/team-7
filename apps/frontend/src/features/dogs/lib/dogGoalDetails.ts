import {
  ArrowRotateLeft,
  CircleCheck,
  CirclePause,
  Plus,
  TrashBin,
} from "@gravity-ui/icons";
import type { TFunction } from "i18next";

import { pluralForm } from "@/lib/plural";

import type { Goal } from "@/features/disciplines/api/disciplinesQueryOptions";
import type { DogGoalAssignment } from "@/features/dogs/api/dogProfileQueryOptions";
import type { MenuAction } from "@/features/dogs/components/ActionsMenu";
import type { GoalStatus } from "@/features/dogs/schemas/statusSchema";

export function dogGoalSummary(
  goal: Goal,
  assignment: DogGoalAssignment | undefined,
  t: TFunction,
) {
  // Own exercise statuses: pausing the goal does not change them (Figma S6).
  const counts = { paused: 0, mastered: 0 };
  for (const exercise of assignment?.exercises ?? []) {
    if (exercise.status !== "in_progress") counts[exercise.status] += 1;
  }
  const summary = [
    t(($) => $.disciplines.exerciseCount[pluralForm(goal.exercises.length)], {
      count: goal.exercises.length,
    }),
  ];
  if (counts.paused) {
    summary.push(
      t(($) => $.status.pausedCount[pluralForm(counts.paused)], {
        count: counts.paused,
      }),
    );
  }
  if (counts.mastered) {
    summary.push(
      t(($) => $.status.masteredCount[pluralForm(counts.mastered)], {
        count: counts.mastered,
      }),
    );
  }
  return summary.join(" · ");
}

export function dogGoalActions(
  status: GoalStatus | undefined,
  dogName: string,
  t: TFunction,
): MenuAction[] {
  const completed = status === "completed";
  const paused = status === "paused";
  // Figma S1 608:15075 (in progress) and S3 608:26363 (paused); a completed
  // goal can be returned to in progress or paused.
  const pause: MenuAction = {
    id: "paused",
    icon: CirclePause,
    label: t(($) => $.status.pauseGoal),
    hint: t(($) => $.status.pauseHint),
  };
  const resume: MenuAction = {
    id: "in_progress",
    icon: ArrowRotateLeft,
    label: t(($) => $.status.resume),
    hint: t(($) => $.status.resumeGoalHint),
  };
  const complete: MenuAction = {
    id: "completed",
    icon: CircleCheck,
    label: t(($) => $.dogProfile.markComplete),
  };
  return [
    ...(paused ? [resume, complete] : completed ? [resume, pause] : [pause]),
    { id: "add", icon: Plus, label: t(($) => $.disciplines.addExercise) },
    {
      id: "remove",
      icon: TrashBin,
      label: t(($) => $.dogProfile.removeGoal),
      hint: t(($) => $.status.removeGoalHint, { name: dogName }),
      danger: true,
    },
  ];
}
