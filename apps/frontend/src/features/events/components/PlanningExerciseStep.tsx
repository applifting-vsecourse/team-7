import { Disclosure } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { QueryFeedback } from "@/features/dogs/components/QueryFeedback";
import type { useScheduleExerciseDialog } from "@/features/events/hooks/useScheduleExerciseDialog";

import { PlanningExerciseGoal } from "./PlanningExerciseGoal";
import { PlanningPausedGroup } from "./PlanningPausedGroup";

type Props = Pick<
  ReturnType<typeof useScheduleExerciseDialog>,
  "exercises" | "groups" | "plannableCount" | "selected" | "toggle"
> & {
  initialDisciplineId?: string;
};

export function PlanningExerciseStep({
  exercises,
  groups,
  plannableCount,
  selected,
  toggle,
  initialDisciplineId,
}: Props) {
  const { t } = useTranslation();
  return (
    <>
      <QueryFeedback query={exercises} />
      {exercises.isSuccess && plannableCount === 0 && (
        <p className="text-sm text-muted">{t(($) => $.planning.noExercises)}</p>
      )}
      {[...groups]
        .sort(
          ([a], [b]) =>
            Number(b === initialDisciplineId) -
            Number(a === initialDisciplineId),
        )
        .map(([id, group], index) => (
          <Disclosure
            key={id}
            defaultExpanded={
              initialDisciplineId ? id === initialDisciplineId : index === 0
            }
          >
            <Disclosure.Heading>
              <Disclosure.Trigger className="flex items-center gap-2 text-lg font-semibold tracking-tight">
                {group.name}
                <Disclosure.Indicator />
              </Disclosure.Trigger>
            </Disclosure.Heading>
            <Disclosure.Content>
              <div className="flex flex-col gap-2 pt-4">
                {[...group.goals].map(([goalId, goal]) => (
                  <PlanningExerciseGoal
                    key={goalId}
                    goal={goal}
                    selected={selected}
                    toggle={toggle}
                  />
                ))}
                {group.pausedGoals.size > 0 && (
                  // Figma S8 621:52343: below the goal cards.
                  <PlanningPausedGroup
                    title={t(($) => $.status.pausedGoals, {
                      count: group.pausedGoals.size,
                    })}
                    items={[...group.pausedGoals]}
                  />
                )}
              </div>
            </Disclosure.Content>
          </Disclosure>
        ))}
    </>
  );
}
