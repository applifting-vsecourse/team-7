import { describe, expect, it } from "vitest";
import { dogDisciplineProgress } from "./dog-discipline-progress";

const discipline = { id: "agility", name: "Agility", description: null };
const exercise = { id: "jump", goal: { disciplineId: discipline.id } };
const completedAt = new Date("2026-10-28T12:00:00Z");
const ratedResult = {
  ratingSum: 5,
  ratingCount: 1,
  successfulAttempts: 2,
  totalAttempts: 3,
};
const input = {
  disciplines: [{ discipline }],
  exercises: [exercise],
  goals: [],
};
const emptyProgress = {
  ...discipline,
  averageRating: null,
  averageSuccessRate: null,
  lastTrainingAt: null,
  exerciseTraining: [],
  goalCount: 0,
  completedGoalCount: 0,
  exerciseCount: 0,
};

describe("dog discipline progress", () => {
  it("excludes lessons with a trainer from discipline progress", () => {
    expect(
      dogDisciplineProgress({
        ...input,
        recent: [{ exerciseId: null, ...ratedResult }],
        latest: [{ exerciseId: null, completedAt }],
      }),
    ).toEqual([emptyProgress]);
  });

  it("excludes exercises from disciplines the dog does not have", () => {
    const otherExercise = { id: "stay", goal: { disciplineId: "obedience" } };
    expect(
      dogDisciplineProgress({
        ...input,
        exercises: [...input.exercises, otherExercise],
        goals: [
          {
            goal: otherExercise.goal,
            status: "completed",
            _count: { exercises: 1 },
          },
        ],
        recent: [{ exerciseId: otherExercise.id, ...ratedResult }],
        latest: [{ exerciseId: otherExercise.id, completedAt }],
      }),
    ).toEqual([emptyProgress]);
  });

  it("returns a null average rating when training has attempts but no rating", () => {
    expect(
      dogDisciplineProgress({
        ...input,
        recent: [
          {
            exerciseId: exercise.id,
            ratingSum: 0,
            ratingCount: 0,
            successfulAttempts: 2,
            totalAttempts: 3,
          },
        ],
        latest: [{ exerciseId: exercise.id, completedAt }],
      }),
    ).toEqual([
      {
        ...emptyProgress,
        averageSuccessRate: 2 / 3,
        lastTrainingAt: completedAt,
        exerciseTraining: [
          { exerciseId: exercise.id, lastTrainingAt: completedAt },
        ],
      },
    ]);
  });
});
