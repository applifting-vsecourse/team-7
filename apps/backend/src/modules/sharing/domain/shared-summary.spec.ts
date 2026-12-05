import { describe, expect, it } from "vitest";
import { sharedSummary, type SharedSummaryInput } from "./shared-summary";

const completedAt = new Date("2026-11-30T08:10:00Z");

const input = (
  patch: Partial<SharedSummaryInput> = {},
): SharedSummaryInput => ({
  dog: {
    id: "dog-a",
    userId: "owner",
    handlerName: "Jana",
    name: "Mája",
    breed: null,
    birthDate: null,
    avatarVersion: null,
  },
  viewerId: null,
  disciplines: [
    { id: "d1", name: "Obedience" },
    { id: "d2", name: "Agility" },
    { id: "d3", name: "Nosework" },
  ],
  goals: [
    {
      status: "in_progress",
      goal: { id: "g1", name: "Recall", disciplineId: "d1" },
      exercises: [
        { status: "in_progress", exercise: { id: "e1", name: "Come" } },
      ],
    },
    {
      status: "completed",
      goal: { id: "g2", name: "Sit", disciplineId: "d1" },
      exercises: [],
    },
    {
      status: "in_progress",
      goal: { id: "g3", name: "Tunnel", disciplineId: "d2" },
      exercises: [],
    },
  ],
  recentRatings: [
    { exerciseId: "e1", total: 8, count: 2 },
    // Not assigned to the dog, still part of the discipline's rating.
    { exerciseId: "e2", total: 5, count: 1 },
    { exerciseId: "e3", total: 2, count: 1 },
    // Outside the shown disciplines: ignored.
    { exerciseId: "other", total: 1, count: 1 },
  ],
  latestTrainings: [
    {
      exerciseId: "e1",
      completedAt,
      rating: 4,
      successfulAttempts: 3,
      totalAttempts: 4,
      note: "Good focus",
    },
  ],
  libraryExercises: [
    { id: "e1", disciplineId: "d1" },
    { id: "e2", disciplineId: "d1" },
    { id: "e3", disciplineId: "d2" },
  ],
  ...patch,
});

describe("shared dog summary", () => {
  it("shows only disciplines with assigned goals, in order", () => {
    const result = sharedSummary(input());
    expect(result.disciplines.map(({ id }) => id)).toEqual(["d1", "d2"]);
    expect(result.stats).toEqual({
      disciplineCount: 2,
      goalCount: 3,
      completedGoalCount: 1,
      averageRating: 15 / 4,
    });
  });

  it("averages ratings per discipline over all its exercises", () => {
    const [obedience, agility] = sharedSummary(input()).disciplines;
    expect(obedience).toMatchObject({
      goalCount: 2,
      completedGoalCount: 1,
      averageRating: 13 / 3,
    });
    expect(agility?.averageRating).toBe(2);
  });

  it("attaches each exercise's latest training", () => {
    const [obedience] = sharedSummary(input()).disciplines;
    expect(obedience?.goals[0]?.exercises).toEqual([
      {
        id: "e1",
        name: "Come",
        status: "in_progress",
        lastTraining: {
          completedAt,
          rating: 4,
          successfulAttempts: 3,
          totalAttempts: 4,
          note: "Good focus",
        },
      },
    ]);
  });

  it("has no averages without ratings", () => {
    const result = sharedSummary(input({ recentRatings: [] }));
    expect(result.stats.averageRating).toBeNull();
    expect(result.disciplines[0]?.averageRating).toBeNull();
  });

  it.each([
    [null, false, null],
    ["stranger", false, null],
    ["owner", true, "dog-a"],
  ] as const)(
    "gives the dog's ID only to its owner (viewer %s)",
    (viewerId, isOwner, dogId) => {
      expect(sharedSummary(input({ viewerId })).viewer).toEqual({
        isOwner,
        dogId,
      });
    },
  );
});
