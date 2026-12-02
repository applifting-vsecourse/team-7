import { describe, expect, it } from "vitest";
import { localCalendar } from "@/shared/domain/local-calendar";
import { trainingStats } from "./training-stats";

const record = (
  startsAt: string,
  completedAt: string | null,
  rating: number | null = null,
  dog = { id: "dog-a", name: "Bára" },
) => ({
  dog,
  startsAt: new Date(startsAt),
  completedAt: completedAt ? new Date(completedAt) : null,
  rating,
  durationMinutes: 20,
});

describe("training stats", () => {
  it("weights measured success by attempts and excludes unmeasured or empty sessions", () => {
    const calendar = localCalendar(new Date("2026-10-28T12:00:00Z"), "UTC");
    const completed = record("2026-10-27T09:00:00Z", "2026-10-27T09:00:00Z", 5);
    const stats = trainingStats(
      [
        { ...completed, successfulAttempts: 1, totalAttempts: 1 },
        { ...completed, successfulAttempts: 1, totalAttempts: 9 },
        { ...completed, successfulAttempts: 0, totalAttempts: 0 },
        completed,
      ],
      calendar,
    );
    expect(stats.successRate).toBe(0.2);
    expect(stats.successHistory).toHaveLength(6);
    expect(stats.successHistory.at(-1)).toEqual({
      weekStart: "2026-10-26",
      successRate: 0.2,
    });
    expect(stats.successHistory.at(-2)?.successRate).toBeNull();
  });
  it("returns empty stats without inventing ratings", () => {
    expect(
      trainingStats([], localCalendar(new Date("2026-10-25T23:30:00Z"), "UTC")),
    ).toEqual({
      weekStart: "2026-10-19",
      weekEnd: "2026-10-25",
      plannedExercises: 0,
      completedExercises: 0,
      dogProgress: [],
      trainingMinutes: 0,
      satisfaction: null,
      successRate: null,
      successHistory: expect.any(Array),
      planHistory: expect.any(Array),
      satisfactionHistory: [],
    });
  });

  it("plan completion per week: missed training lowers it, empty week is null, current week matches completed/planned", () => {
    const calendar = localCalendar(new Date("2026-10-28T12:00:00Z"), "UTC");
    const stats = trainingStats(
      [
        record("2026-10-20T09:00:00Z", "2026-10-20T09:00:00Z"),
        record("2026-10-21T09:00:00Z", null),
        record("2026-10-27T09:00:00Z", "2026-10-27T09:00:00Z"),
        record("2026-10-29T09:00:00Z", null),
        record("2026-10-30T09:00:00Z", null),
      ],
      calendar,
    );
    expect(stats.planHistory).toHaveLength(6);
    expect(stats.planHistory.at(-2)).toEqual({
      weekStart: "2026-10-19",
      rate: 0.5,
    });
    expect(stats.planHistory.at(-3)?.rate).toBeNull();
    expect(stats.planHistory.at(-1)?.rate).toBe(
      stats.completedExercises / stats.plannedExercises,
    );
  });

  it("counts this week's completions and averages only rated ones", () => {
    const calendar = localCalendar(new Date("2026-10-28T12:00:00Z"), "UTC");
    expect(
      trainingStats(
        [
          record("2026-10-27T09:00:00Z", "2026-10-27T09:00:00Z", 5),
          record("2026-10-27T10:00:00Z", "2026-10-27T10:00:00Z", 3),
          record("2026-10-26T09:00:00Z", "2026-10-26T09:00:00Z"),
          record("2026-10-24T09:00:00Z", "2026-10-24T09:00:00Z", 1),
        ],
        calendar,
      ),
    ).toMatchObject({
      completedExercises: 3,
      plannedExercises: 3,
      trainingMinutes: 60,
      satisfaction: 4,
    });
  });

  it("counts open trainings this week as planned and completions by their completion day", () => {
    // Monday 00:30 in Prague.
    const calendar = localCalendar(
      new Date("2026-10-25T23:30:00Z"),
      "Europe/Prague",
    );
    expect(
      trainingStats(
        [
          record("2026-01-01T09:00:00Z", null),
          record("2026-10-25T22:30:00Z", "2026-10-25T23:15:00Z", 5),
          record("2026-10-26T23:00:00Z", null),
          record("2026-10-27T23:00:00Z", null),
          record("2026-10-25T08:00:00Z", "2026-10-25T08:00:00Z", 3),
        ],
        calendar,
      ),
    ).toEqual({
      weekStart: "2026-10-26",
      weekEnd: "2026-11-01",
      completedExercises: 1,
      plannedExercises: 3,
      dogProgress: [
        { dog: { id: "dog-a", name: "Bára" }, completed: 1, planned: 3 },
      ],
      trainingMinutes: 20,
      satisfaction: 5,
      successRate: null,
      successHistory: expect.any(Array),
      planHistory: expect.any(Array),
      satisfactionHistory: [
        { weekStart: "2026-10-19", rating: 3 },
        { weekStart: "2026-10-26", rating: 5 },
      ],
    });
  });

  it("bounds history to 42 local days and retains the first chart week across time zones", () => {
    const calendar = localCalendar(
      new Date("2026-10-25T23:30:00Z"),
      "Europe/Prague",
    );
    const boundary = record("2026-09-20T22:00:00Z", "2026-09-20T22:00:00Z", 5);
    const outside = record("2026-09-20T21:59:59Z", "2026-09-20T21:59:59Z", 1);
    expect(
      trainingStats([boundary, outside], calendar).satisfactionHistory,
    ).toEqual([{ weekStart: "2026-09-21", rating: 5 }]);
  });

  it("splits this week's completed and planned trainings per dog, sorted by name", () => {
    const calendar = localCalendar(new Date("2026-10-28T12:00:00Z"), "UTC");
    const cyril = { id: "dog-c", name: "Cyril" };
    const ada = { id: "dog-b", name: "Ada" };
    expect(
      trainingStats(
        [
          record("2026-10-27T09:00:00Z", "2026-10-27T09:00:00Z", 4, cyril),
          record("2026-10-29T09:00:00Z", null, null, cyril),
          record("2026-10-30T09:00:00Z", null, null, ada),
          // Last week's completion belongs to no dog's row.
          record("2026-10-20T09:00:00Z", "2026-10-20T09:00:00Z", 4),
        ],
        calendar,
      ).dogProgress,
    ).toEqual([
      { dog: ada, completed: 0, planned: 1 },
      { dog: cyril, completed: 1, planned: 2 },
    ]);
  });

  it("counts a completed lesson with a trainer without a rating", () => {
    const calendar = localCalendar(new Date("2026-10-28T12:00:00Z"), "UTC");
    expect(
      trainingStats(
        [
          // The lesson: completed, never rated.
          record("2026-10-27T17:00:00Z", "2026-10-27T17:00:00Z"),
          record("2026-10-26T09:00:00Z", "2026-10-26T09:00:00Z", 4),
          record("2026-10-26T17:00:00Z", null),
        ],
        calendar,
      ),
    ).toMatchObject({
      completedExercises: 2,
      plannedExercises: 3,
      satisfaction: 4,
    });
  });
});
