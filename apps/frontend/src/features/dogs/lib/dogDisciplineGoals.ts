import type { Goal } from "@/features/disciplines/api/disciplinesQueryOptions";
import type { DogGoalAssignment } from "@/features/dogs/api/dogProfileQueryOptions";
import type { GoalStatus } from "@/features/dogs/schemas/statusSchema";

export function groupDogDisciplineGoals(
  goals: Goal[],
  assignments: DogGoalAssignment[],
) {
  const assignmentsByGoal = new Map(
    assignments.map((item) => [item.goalId, item]),
  );
  const withStatus = (status: GoalStatus) =>
    goals.filter((goal) => assignmentsByGoal.get(goal.id)?.status === status);
  return {
    active: withStatus("in_progress"),
    paused: withStatus("paused"),
    done: withStatus("completed"),
    unassigned: goals.filter((goal) => !assignmentsByGoal.has(goal.id)),
    assignmentsByGoal,
    exerciseCount: assignments.reduce(
      (count, goal) => count + goal.exercises.length,
      0,
    ),
  };
}
