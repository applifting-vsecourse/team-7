import { describe, expect, it } from "vitest";

import type { ScheduledEvent } from "@/features/events/api/eventsQueryOptions";

import { exerciseProgress } from "./exerciseProgress";

const session = (id: string, successfulAttempts: number, totalAttempts = 10) =>
  ({ id, successfulAttempts, totalAttempts }) as ScheduledEvent;

describe("exercise progress", () => {
  it("compares the first and last three sessions by all attempts", () => {
    const result = exerciseProgress([
      session("a", 3),
      session("b", 4),
      session("c", 2, 5),
      session("d", 6),
      session("e", 8),
      session("f", 9),
    ]);
    expect(result.start).toBeCloseTo(9 / 25);
    expect(result.now).toBeCloseTo(23 / 30);
  });

  it("has no comparison until there are more sessions than the window", () => {
    const result = exerciseProgress([
      session("a", 3),
      session("b", 4),
      session("c", 5),
    ]);
    expect(result.start).toBeNull();
    expect(result.now).toBeNull();
  });

  it("marks sessions that beat every earlier one, not the first or a tie", () => {
    const { records } = exerciseProgress([
      session("a", 5),
      session("b", 5),
      session("c", 7),
      session("d", 6),
      session("e", 9),
    ]);
    expect([...records]).toEqual(["c", "e"]);
  });
});
