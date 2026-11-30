import { describe, expect, it } from "vitest";

import { goalReady, masteryReady } from "./mastery";

const session = (successfulAttempts: number, totalAttempts = 10) => ({
  successfulAttempts,
  totalAttempts,
});

describe("mastery", () => {
  it("needs three measured sessions", () => {
    expect(masteryReady([session(10), session(10)])).toBe(false);
  });

  it("is ready when each of the last three reached 80 %, whatever came before", () => {
    expect(
      masteryReady([session(2), session(8), session(9), session(10)]),
    ).toBe(true);
  });

  it("is not ready when one of the last three is below 80 %", () => {
    expect(masteryReady([session(9), session(79, 100), session(10)])).toBe(
      false,
    );
  });

  it("is ready only when every active exercise is mastered", () => {
    expect(goalReady([{ status: "mastered" }, { status: "paused" }])).toBe(
      true,
    );
    expect(goalReady([{ status: "mastered" }, { status: "in_progress" }])).toBe(
      false,
    );
    expect(goalReady([{ status: "paused" }])).toBe(false);
    expect(goalReady([])).toBe(false);
  });
});
