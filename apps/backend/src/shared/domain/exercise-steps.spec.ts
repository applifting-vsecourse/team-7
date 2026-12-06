import { describe, expect, it } from "vitest";
import { exerciseSteps } from "./exercise-steps";

describe("exercise steps", () => {
  it("leaves steps alone when the request doesn't send them", () => {
    expect(exerciseSteps(undefined)).toBeUndefined();
  });

  it("trims text, drops blank rows and keeps IDs and order", () => {
    expect(
      exerciseSteps([
        { id: "b", text: "  Reward.  " },
        { id: "x", text: "   " },
        { id: "a", text: "Call once." },
        { id: "y", text: "" },
      ]),
    ).toEqual([
      { id: "b", text: "Reward." },
      { id: "a", text: "Call once." },
    ]);
  });

  it("returns an empty list when every row is blank, so steps can be cleared", () => {
    expect(exerciseSteps([{ id: "x", text: " " }])).toEqual([]);
  });
});
