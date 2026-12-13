import { describe, expect, it } from "vitest";
import {
  hasMeasurement,
  repeatRuleChanged,
  sessionResultError,
} from "./session-result";

describe("sessionResultError", () => {
  const counts = {
    successfulAttempts: 3,
    totalAttempts: 5,
    elapsedSeconds: 60,
  };

  it("accepts a rated exercise with or without measurement", () => {
    expect(sessionResultError("exercise", { rating: 4 })).toBeUndefined();
    expect(
      sessionResultError("exercise", { rating: 4, ...counts }),
    ).toBeUndefined();
    expect(
      sessionResultError("exercise", {
        rating: 4,
        successfulAttempts: null,
        totalAttempts: null,
        elapsedSeconds: null,
      }),
    ).toBeUndefined();
  });

  it("requires every measurement field together", () => {
    expect(
      sessionResultError("exercise", { rating: 4, totalAttempts: 5 }),
    ).toBe("Provide all measurement fields together");
    expect(
      sessionResultError("exercise", {
        rating: 4,
        ...counts,
        elapsedSeconds: -1,
      }),
    ).toBe("Provide all measurement fields together");
  });

  it("rejects more successful attempts than total", () => {
    expect(
      sessionResultError("exercise", {
        rating: 4,
        ...counts,
        successfulAttempts: 6,
      }),
    ).toBe("Successful attempts cannot exceed total attempts");
  });

  it("requires a rating for an exercise", () => {
    expect(sessionResultError("exercise", {})).toBe(
      "Rate the exercise from 1 to 5",
    );
  });

  it("allows a lesson only to be marked done", () => {
    expect(sessionResultError("lesson", {})).toBeUndefined();
    expect(sessionResultError("lesson", { note: "x" })).toBe(
      "A lesson has no rating or note",
    );
    expect(sessionResultError("lesson", counts)).toBe(
      "Provide all measurement fields together",
    );
  });

  it("tells whether a measurement was sent", () => {
    expect(hasMeasurement({ rating: 1 })).toBe(false);
    expect(hasMeasurement({ elapsedSeconds: null })).toBe(true);
  });
});

describe("repeatRuleChanged", () => {
  const series = { days: [3, 1], endType: "weeks", weeks: 4, until: "" };
  const repeat = { days: [1, 3], endType: "weeks" as const, weeks: 4 };

  it("keeps the rule when repeat is left out", () => {
    expect(repeatRuleChanged(undefined, series)).toBe(false);
  });

  it("changes when a rule is removed or added", () => {
    expect(repeatRuleChanged(null, series)).toBe(true);
    expect(repeatRuleChanged(null, null)).toBe(false);
    expect(repeatRuleChanged(repeat, null)).toBe(true);
  });

  it("ignores day order and compares the end that applies", () => {
    expect(repeatRuleChanged(repeat, series)).toBe(false);
    expect(repeatRuleChanged({ ...repeat, weeks: 5 }, series)).toBe(true);
    expect(repeatRuleChanged({ ...repeat, days: [1] }, series)).toBe(true);
    expect(
      repeatRuleChanged(
        { ...repeat, endType: "date", until: "2027-01-01" },
        { ...series, endType: "date", until: "2027-01-01", weeks: 9 },
      ),
    ).toBe(false);
  });
});
