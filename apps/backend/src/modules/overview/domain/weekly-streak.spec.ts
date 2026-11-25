import { describe, expect, it } from "vitest";
import { weeklyStreak } from "./weekly-streak";

// Current week: Monday 2026-10-26 – Sunday 2026-11-01.
const weekStart = "2026-10-26";

describe("weekly streak", () => {
  it("is empty without trainings", () => {
    expect(weeklyStreak([], weekStart)).toEqual({ weeks: 0, paused: false });
  });

  it("counts consecutive weeks with a training, several in a week count once", () => {
    expect(
      weeklyStreak(
        ["2026-10-26", "2026-10-25", "2026-10-19", "2026-10-13", "2026-10-12"],
        weekStart,
      ),
    ).toEqual({ weeks: 3, paused: false });
  });

  it("keeps the streak while the current week has no training yet", () => {
    expect(weeklyStreak(["2026-10-25", "2026-10-13"], weekStart)).toEqual({
      weeks: 2,
      paused: false,
    });
  });

  it("tolerates one empty week and reports the pause until the handler trains again", () => {
    expect(weeklyStreak(["2026-10-13", "2026-10-06"], weekStart)).toEqual({
      weeks: 2,
      paused: true,
    });
    expect(
      weeklyStreak(["2026-10-27", "2026-10-13", "2026-10-06"], weekStart),
    ).toEqual({ weeks: 3, paused: false });
  });

  it("breaks after two empty weeks in a row", () => {
    expect(weeklyStreak(["2026-10-06"], weekStart)).toEqual({
      weeks: 0,
      paused: false,
    });
    expect(weeklyStreak(["2026-10-26", "2026-09-29"], weekStart)).toEqual({
      weeks: 1,
      paused: false,
    });
  });

  it("is not bounded by the 42-day statistics window", () => {
    const days = Array.from({ length: 20 }, (_, index) =>
      new Date(Date.parse(weekStart) - index * 7 * 86400000)
        .toISOString()
        .slice(0, 10),
    );
    expect(weeklyStreak(days, weekStart).weeks).toBe(20);
  });
});
