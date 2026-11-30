import { describe, expect, it } from "vitest";
import { localCalendar, localDayOf } from "@/shared/domain/local-calendar";
import { type MonthRecord, monthlyRecap, recapMonth } from "./monthly-recap";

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
const november = { month: "2026-11-01", previous: "2026-10-01" };

describe("monthly recap", () => {
  const at = (iso: string) =>
    recapMonth(localCalendar(new Date(iso), "Europe/Prague"));

  it("is about the last month during the first week of a month", () => {
    expect(at("2026-12-01T08:00:00Z")).toEqual(november);
    expect(at("2026-12-07T20:00:00Z")).toEqual(november);
    expect(at("2026-12-08T08:00:00Z")).toBeNull();
    expect(at("2026-01-03T08:00:00Z")).toEqual({
      month: "2025-12-01",
      previous: "2025-11-01",
    });
  });

  it("is empty for a month without a completed training", () => {
    expect(
      monthlyRecap([record("2026-10-10T08:00:00Z")], november, dayOf),
    ).toBeNull();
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
      november,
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
    expect(result?.perDay).toHaveLength(30);
    expect(result?.perDay[0]).toBe(1);
    expect(result?.perDay[10]).toBe(2);
  });
});
