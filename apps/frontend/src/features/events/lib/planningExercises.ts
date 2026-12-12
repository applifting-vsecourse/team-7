import { isPlannable } from "@/features/dogs/lib/exerciseStatus";
import type { PlanningExercise } from "@/features/events/api/eventsQueryOptions";
import type { ScheduleValues } from "@/features/events/schemas/scheduleSchema";

import { recurrenceDates } from "./recurrence";

export function groupPlanningExercises(exercises: PlanningExercise[]) {
  // Paused goals and exercises are listed read-only (Figma S8 / S8b).
  const groups = new Map<
    string,
    {
      name: string;
      goals: Map<
        string,
        { name: string; items: PlanningExercise[]; paused: [string, string][] }
      >;
      pausedGoals: Map<string, string>;
    }
  >();
  for (const item of exercises) {
    if (!groups.has(item.disciplineId)) {
      groups.set(item.disciplineId, {
        name: item.disciplineName,
        goals: new Map(),
        pausedGoals: new Map(),
      });
    }
    const group = groups.get(item.disciplineId)!;
    if (item.goalStatus === "paused") {
      group.pausedGoals.set(item.goalId, item.goalName);
      continue;
    }
    const goal = group.goals.get(item.goalId) ?? {
      name: item.goalName,
      items: [],
      paused: [],
    };
    if (isPlannable(item.goalStatus, item.status)) goal.items.push(item);
    else goal.paused.push([item.id, item.name]);
    group.goals.set(item.goalId, goal);
  }
  const plannableCount = [...groups.values()].reduce(
    (sum, group) =>
      sum +
      [...group.goals.values()].reduce((n, goal) => n + goal.items.length, 0),
    0,
  );
  return { groups, plannableCount };
}

export function countPlannedOccurrences(rows: ScheduleValues["exercises"]) {
  return rows.reduce(
    (count, row) => count + Math.max(1, recurrenceDates(row).length),
    0,
  );
}

export function planExerciseTimes(
  selected: PlanningExercise[],
  previous: ScheduleValues["exercises"],
  startDate: string,
): ScheduleValues {
  return {
    exercises: selected.map(
      (item) =>
        previous.find((row) => row.exerciseId === item.id) ?? {
          exerciseId: item.id,
          date: startDate,
          time: "07:15",
          durationMinutes: 10,
        },
    ),
  };
}

export function planLessonTime(date: string): ScheduleValues {
  return {
    exercises: [
      { exerciseId: "lesson", date, time: "17:00", durationMinutes: 60 },
    ],
  };
}
