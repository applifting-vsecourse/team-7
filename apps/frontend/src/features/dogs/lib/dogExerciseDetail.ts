import {
  ArrowRotateLeft,
  CircleCheck,
  CirclePause,
  TrashBin,
} from "@gravity-ui/icons";
import type { TFunction } from "i18next";

import type { DogExerciseDetail } from "@/entities/dog/api/dogExerciseQueryOptions";

import type { MenuAction } from "@/features/dogs/components/ActionsMenu";

export function dogExerciseActions(
  { dog, exercise: { status } }: DogExerciseDetail,
  t: TFunction,
): MenuAction[] {
  // Figma S4 608:15330 (in progress), S5b 619:25095 (paused); a mastered
  // exercise offers pausing instead of mastering.
  const pause: MenuAction = {
    id: "paused",
    icon: CirclePause,
    label: t(($) => $.status.pauseExercise),
    hint: t(($) => $.status.pauseHint),
  };
  const resume: MenuAction = {
    id: "in_progress",
    icon: ArrowRotateLeft,
    label: t(($) => $.status.resume),
    hint: t(($) => $.status.resumeExerciseHint),
  };
  const master: MenuAction = {
    id: "mastered",
    icon: CircleCheck,
    label: t(($) => $.status.markMastered),
    hint: t(($) => $.status.markMasteredHint, { name: dog.name }),
  };
  return [
    ...(status === "paused"
      ? [resume, master]
      : status === "mastered"
        ? [resume, pause]
        : [pause, master]),
    {
      id: "remove",
      icon: TrashBin,
      label: t(($) => $.dogProfile.removeExercise),
      hint: t(($) => $.exerciseDetail.removeDescription, { name: dog.name }),
      danger: true,
    },
  ];
}

export function exerciseSchedulingHint(
  { status, goalStatus, goal }: DogExerciseDetail["exercise"],
  t: TFunction,
) {
  // Why the exercise can't be scheduled now; the own status first, because
  // it is changed right here.
  if (status === "paused") {
    return t(($) => $.status.notPlannable.exercisePaused);
  }
  if (status === "mastered") {
    return t(($) => $.status.notPlannable.exerciseMastered);
  }
  if (goalStatus === "paused") {
    return t(($) => $.status.notPlannable.goalPaused, { goal: goal.name });
  }
  if (goalStatus === "completed") {
    return t(($) => $.status.notPlannable.goalCompleted, { goal: goal.name });
  }
  return null;
}
