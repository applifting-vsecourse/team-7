import { Checkbox } from "@heroui/react";
import { useTranslation } from "react-i18next";

import type { PlanningExercise } from "@/features/events/api/eventsQueryOptions";

import { PlanningPausedGroup } from "./PlanningPausedGroup";

type Props = {
  goal: { name: string; items: PlanningExercise[]; paused: [string, string][] };
  selected: string[];
  toggle: (ids: string[], checked: boolean) => void;
};

export function PlanningExerciseGoal({ goal, selected, toggle }: Props) {
  const { t } = useTranslation();
  const { items } = goal;
  const count = items.filter((item) => selected.includes(item.id)).length;
  return (
    <div className="flex flex-col gap-2 rounded-3xl bg-surface p-4 shadow-card">
      {items.length ? (
        <Checkbox
          isSelected={count === items.length}
          isIndeterminate={count > 0 && count < items.length}
          onChange={(checked) =>
            toggle(
              items.map((item) => item.id),
              checked,
            )
          }
        >
          <Checkbox.Content>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <span className="font-semibold">{goal.name}</span>
          </Checkbox.Content>
        </Checkbox>
      ) : (
        // Every exercise is paused: nothing to select.
        <span className="font-semibold">{goal.name}</span>
      )}
      <div className="flex flex-col gap-2 pl-8">
        {items.map((item) => (
          <Checkbox
            key={item.id}
            isSelected={selected.includes(item.id)}
            onChange={(checked) => toggle([item.id], checked)}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <span className="text-sm">{item.name}</span>
            </Checkbox.Content>
          </Checkbox>
        ))}
        {goal.paused.length > 0 && (
          // Figma S8b 622:91637 "Show paused".
          <PlanningPausedGroup
            title={t(($) => $.status.pausedExercises, {
              count: goal.paused.length,
            })}
            items={goal.paused}
          />
        )}
      </div>
    </div>
  );
}
