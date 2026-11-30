import { describe, expect, it } from "vitest";
import { localCalendar } from "@/shared/domain/local-calendar";
import { type ReturnRecord, welcomeBack } from "./welcome-back";

const calendar = localCalendar(
  new Date("2026-11-30T10:00:00Z"),
  "Europe/Prague",
);
const record = (
  completedAt: string,
  exercise: string | null = "recall",
  attempts: [number, number] | null = null,
): ReturnRecord => ({
  dog: { id: "dog-a", name: "Mája" },
  exercise: exercise ? { id: exercise, name: exercise } : null,
  completedAt: new Date(completedAt),
  successfulAttempts: attempts?.[0] ?? null,
  totalAttempts: attempts?.[1] ?? null,
});

describe("welcome back", () => {
  it("stays hidden without a pause or without any training", () => {
    expect(welcomeBack([], calendar)).toBeNull();
    expect(welcomeBack([record("2026-11-17T10:00:00Z")], calendar)).toBeNull();
  });

  it("suggests the last exercise with its result after a pause", () => {
    expect(
      welcomeBack(
        [
          record("2026-11-01T10:00:00Z", "heel", [9, 10]),
          record("2026-11-15T10:00:00Z", "recall", [8, 10]),
          record("2026-11-15T12:00:00Z", null), // a lesson has no exercise
        ],
        calendar,
      ),
    ).toEqual({
      dog: { id: "dog-a", name: "Mája" },
      exercise: { id: "recall", name: "recall" },
      easier: false,
      lastResult: { successful: 8, total: 10 },
    });
  });

  it("suggests what the dog does best after a long pause", () => {
    const result = welcomeBack(
      [
        record("2026-08-01T10:00:00Z", "heel", [9, 10]),
        record("2026-08-05T10:00:00Z", "recall", [4, 10]),
      ],
      calendar,
    );
    expect(result).toMatchObject({
      exercise: { id: "heel" },
      easier: true,
      lastResult: { successful: 9, total: 10 },
    });
  });
});
