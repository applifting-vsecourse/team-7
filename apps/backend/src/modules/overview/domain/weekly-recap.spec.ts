import { describe, expect, it } from "vitest";
import { localCalendar, localDayOf } from "@/shared/domain/local-calendar";
import { type RecapRecord, recapWeekStart, weeklyRecap } from "./weekly-recap";

const dayOf = localDayOf("Europe/Prague");
const record = (
  completedAt: string,
  exerciseId: string | null = "recall",
  attempts: [number, number] | null = null,
  dogId = "dog-a",
): RecapRecord => ({
  dogId,
  dog: { id: dogId, name: dogId === "dog-a" ? "Mája" : "Bára" },
  exerciseId,
  exercise: exerciseId ? { id: exerciseId, name: exerciseId } : null,
  completedAt: new Date(completedAt),
  durationMinutes: 20,
  successfulAttempts: attempts?.[0] ?? null,
  totalAttempts: attempts?.[1] ?? null,
});

describe("weekly recap", () => {
  const at = (iso: string) =>
    recapWeekStart(localCalendar(new Date(iso), "Europe/Prague"));

  it("is about this week on Sunday and the last one on Monday and Tuesday", () => {
    expect(at("2026-11-29T18:00:00Z")).toBe("2026-11-23"); // Sunday
    expect(at("2026-11-30T08:00:00Z")).toBe("2026-11-23"); // Monday
    expect(at("2026-12-01T08:00:00Z")).toBe("2026-11-23"); // Tuesday
    expect(at("2026-12-02T08:00:00Z")).toBeNull(); // Wednesday
    expect(at("2026-11-28T08:00:00Z")).toBeNull(); // Saturday
  });

  it("is empty for a week without a completed training", () => {
    expect(
      weeklyRecap([record("2026-11-20T08:00:00Z")], [], "2026-11-23", dayOf),
    ).toBeNull();
  });

  it("sums the week, lists its dogs and counts next week's plan per day", () => {
    const result = weeklyRecap(
      [
        record("2026-11-20T08:00:00Z"),
        record("2026-11-23T08:00:00Z"),
        record("2026-11-29T23:30:00Z", "heel", null, "dog-b"), // Monday 00:30 in Prague
        record("2026-11-29T20:00:00Z", "heel", null, "dog-b"),
      ],
      ["2026-11-30", "2026-11-30", "2026-12-03"],
      "2026-11-23",
      dayOf,
    );
    expect(result).toMatchObject({
      weekStart: "2026-11-23",
      weekEnd: "2026-11-29",
      completed: 2,
      minutes: 40,
      dogs: [
        { id: "dog-a", name: "Mája" },
        { id: "dog-b", name: "Bára" },
      ],
      nextWeek: { weekStart: "2026-11-30", planned: [2, 0, 0, 1, 0, 0, 0] },
    });
  });

  it("names the biggest gain against the last three measured sessions before the week", () => {
    const result = weeklyRecap(
      [
        record("2026-11-01T08:00:00Z", "recall", [1, 10]), // older than the baseline
        record("2026-11-10T08:00:00Z", "recall", [4, 10]),
        record("2026-11-12T08:00:00Z", "recall", [5, 10]),
        record("2026-11-14T08:00:00Z", "recall", [6, 10]),
        record("2026-11-24T08:00:00Z", "recall", [8, 10]),
        record("2026-11-15T08:00:00Z", "heel", [9, 10]),
        record("2026-11-25T08:00:00Z", "heel", [5, 10]), // a drop is no gain
        record("2026-11-26T08:00:00Z", "sit", [10, 10]), // nothing to compare with
      ],
      [],
      "2026-11-23",
      dayOf,
    );
    expect(result?.biggestGain).toEqual({
      dog: { id: "dog-a", name: "Mája" },
      exercise: { id: "recall", name: "recall" },
      delta: 30,
    });
  });
});
