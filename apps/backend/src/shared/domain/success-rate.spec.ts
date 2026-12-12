import { describe, expect, it } from "vitest";
import { successRate } from "./success-rate";

describe("success rate", () => {
  it("weights each result by its number of attempts", () => {
    expect(
      successRate([
        { successfulAttempts: 1, totalAttempts: 1 },
        { successfulAttempts: 1, totalAttempts: 9 },
      ]),
    ).toBe(0.2);
  });

  it("returns null when no result has measured attempts", () => {
    expect(
      successRate([
        {},
        { successfulAttempts: null, totalAttempts: 2 },
        { successfulAttempts: 0, totalAttempts: 0 },
      ]),
    ).toBeNull();
  });

  it("counts measured results with no successes", () => {
    expect(successRate([{ successfulAttempts: 0, totalAttempts: 2 }])).toBe(0);
  });
});
