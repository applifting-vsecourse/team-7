import { describe, expect, it } from "vitest";
import { localDayOf } from "@/shared/domain/local-calendar";
import {
  type MonthRecord,
  monthLength,
  monthlyRecap,
  previousMonth,
} from "./monthly-recap";

const dayOf = localDayOf("Europe/Prague");
const record = (
  completedAt: string,
  exercise: string | null = "recall",
  attempts: [number, number] | null = null,
): MonthRecord => ({
  exercise: exercise ? { id: exercise, name: exercise } : null,
  completedAt: new Date(completedAt),
  successfulAttempts: attempts?.[0] ?? null,
  totalAttempts: attempts?.[1] ?? null,
});

describe("monthly recap", () => {
  it("knows month lengths and the month before across years", () => {
    expect(monthLength("2026-02-01")).toBe(28);
    expect(monthLength("2028-02-01")).toBe(29);
    expect(monthLength("2026-12-01")).toBe(31);
    expect(previousMonth("2026-01-01")).toBe("2025-12-01");
  });

  it("answers an empty month with zeros", () => {
    expect(
      monthlyRecap([record("2026-10-10T08:00:00Z")], "2026-11-01", dayOf),
    ).toMatchObject({
      completed: 0,
      activeDays: 0,
      previousCompleted: 1,
      bestDay: null,
      topExercise: null,
      successRate: null,
    });
  });

  it("counts days in local time and compares with the month before", () => {
    const result = monthlyRecap(
      [
        record("2026-10-10T08:00:00Z"),
        record("2026-10-31T23:30:00Z"), // 1 November 00:30 in Prague
        record("2026-11-11T07:00:00Z", "heel", [3, 10]),
        record("2026-11-11T16:00:00Z", "heel", [7, 10]),
        record("2026-11-20T08:00:00Z", null),
      ],
      "2026-11-01",
      dayOf,
    );
    expect(result).toMatchObject({
      month: "2026-11-01",
      completed: 4,
      activeDays: 3,
      previousCompleted: 1,
      bestDay: "2026-11-11",
      topExercise: { id: "heel", name: "heel", count: 2 },
      successRate: 0.5,
    });
    expect(result.perDay).toHaveLength(30);
    expect(result.perDay[0]).toBe(1);
    expect(result.perDay[10]).toBe(2);
  });
});
