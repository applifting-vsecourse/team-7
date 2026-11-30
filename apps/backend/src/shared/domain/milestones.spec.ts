import { describe, expect, it } from "vitest";
import {
  addMonths,
  isTrainingMilestone,
  milestones,
  nextTrainingMilestone,
} from "./milestones";

const day = (date: string) => new Date(`${date}T10:00:00Z`);
const days = (count: number, from = "2026-01-01") =>
  Array.from(
    { length: count },
    (_, index) => new Date(day(from).getTime() + index * 3600000),
  );

describe("dog milestones", () => {
  it("has none without trainings and points to the first one", () => {
    expect(milestones([], [], day("2026-11-30"))).toEqual({
      items: [],
      next: { count: 1, remaining: 1 },
    });
  });

  it("marks trainings 1, 5, 10, 25, then every 50th, dated by that training", () => {
    const completions = days(101);
    const { items, next } = milestones(completions, [], day("2026-01-02"));
    expect(items).toEqual(
      [100, 50, 25, 10, 5, 1].map((count) => ({
        kind: "trainings",
        count,
        reachedAt: completions[count - 1],
      })),
    );
    expect(next).toEqual({ count: 150, remaining: 49 });
    expect(
      [1, 2, 5, 10, 15, 20, 25, 30, 49, 50, 51, 75, 100, 150].filter(
        isTrainingMilestone,
      ),
    ).toEqual([1, 5, 10, 25, 50, 100, 150]);
  });

  it("points to the next milestone, also among the early ones", () => {
    expect(
      [0, 1, 4, 5, 9, 24, 25, 49, 50, 120].map(nextTrainingMilestone),
    ).toEqual([1, 5, 5, 10, 10, 25, 50, 50, 100, 150]);
  });

  it("lists completed goals by their completion date", () => {
    const goal = { id: "g1", name: "Recall", completedAt: day("2026-02-01") };
    expect(milestones([], [goal], day("2026-11-30")).items).toEqual([
      {
        kind: "goal",
        goal: { id: "g1", name: "Recall" },
        reachedAt: goal.completedAt,
      },
    ]);
  });

  it("celebrates 1, 2, 3 and 6 months, then every year, on the day itself", () => {
    const anniversaries = (now: string) =>
      milestones([day("2025-01-31")], [], day(now))
        .items.filter((item) => item.kind === "anniversary")
        .map((item) => item.kind === "anniversary" && item.months);
    expect(anniversaries("2025-02-27")).toEqual([]);
    expect(anniversaries("2025-02-28")).toEqual([1]);
    expect(anniversaries("2027-01-31")).toEqual([24, 12, 6, 3, 2, 1]);
  });

  it("orders all kinds newest first", () => {
    const { items } = milestones(
      [day("2026-01-01")],
      [{ id: "g1", name: "Recall", completedAt: day("2026-01-15") }],
      day("2026-02-10"),
    );
    expect(items.map((item) => item.kind)).toEqual([
      "anniversary",
      "goal",
      "trainings",
    ]);
  });

  it("clamps a missing day to the end of the month", () => {
    expect(addMonths(day("2026-01-31"), 1)).toEqual(day("2026-02-28"));
    expect(addMonths(day("2026-08-31"), 6)).toEqual(day("2027-02-28"));
  });
});
