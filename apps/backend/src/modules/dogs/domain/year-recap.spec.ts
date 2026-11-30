import { describe, expect, it } from "vitest";
import { localDayOf } from "@/shared/domain/local-calendar";
import { type YearRecord, recapYear, yearRecap } from "./year-recap";

const local = {
  dayOf: localDayOf("UTC"),
  hourOf: (date: Date) => date.getUTCHours(),
};
const record = (
  completedAt: string,
  exercise = "recall",
  attempts: [number, number] | null = null,
): YearRecord => ({
  exercise: { id: exercise, name: exercise },
  completedAt: new Date(completedAt),
  durationMinutes: 15,
  successfulAttempts: attempts?.[0] ?? null,
  totalAttempts: attempts?.[1] ?? null,
});
// Mondays from 5 January 2026, 7:00 UTC.
const monday = (week: number, hour = 7) =>
  new Date(Date.UTC(2026, 0, 5 + week * 7, hour)).toISOString();

describe("year recap", () => {
  it("is offered in December for this year and in January for the last", () => {
    expect(recapYear("2026-12-01")).toBe(2026);
    expect(recapYear("2027-01-31")).toBe(2026);
    expect(recapYear("2026-11-30")).toBeNull();
  });

  it("needs enough trainings in that year", () => {
    const records = Array.from({ length: 19 }, (_, week) =>
      record(monday(week)),
    );
    expect(yearRecap(2026, records, [], local)).toBeNull();
  });

  it("sums the year with months, top exercises, the leap, the streak and the type", () => {
    const records = [
      record("2025-12-31T08:00:00Z"), // last year
      ...Array.from({ length: 10 }, (_, week) =>
        record(monday(week), "recall", [3 + Math.floor(week / 2), 10]),
      ),
      ...Array.from({ length: 8 }, (_, week) =>
        record(monday(week + 20), "heel"),
      ),
      ...Array.from({ length: 4 }, (_, week) =>
        record(monday(week + 30), "sit"),
      ),
    ];
    const result = yearRecap(
      2026,
      records,
      [
        {
          id: "g1",
          name: "Recall",
          completedAt: new Date("2026-06-01T10:00Z"),
        },
        { id: "g0", name: "Old", completedAt: new Date("2025-06-01T10:00Z") },
      ],
      local,
    );
    expect(result).toMatchObject({
      year: 2026,
      trainings: 22,
      minutes: 330,
      topExercises: [
        { id: "recall", count: 10 },
        { id: "heel", count: 8 },
        { id: "sit", count: 4 },
      ],
      biggestLeap: { exercise: { id: "recall" }, from: 33, to: 67 },
      longestStreakWeeks: 10,
      handlerType: { kind: "early", share: 100 },
      goals: [{ id: "g1", name: "Recall" }],
    });
    expect(result?.perMonth.reduce((sum, count) => sum + count)).toBe(22);
  });
});
