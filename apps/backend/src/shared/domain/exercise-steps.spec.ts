import { describe, expect, it } from "vitest";
import { exerciseSteps, readExerciseSteps } from "./exercise-steps";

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

describe("reading stored exercise steps", () => {
  it("keeps only id and text of well-formed steps", () => {
    expect(
      readExerciseSteps([
        { id: "a", text: "Call once.", extra: "secret" },
        { id: 1, text: "bad id" },
        "not a step",
        null,
      ]),
    ).toEqual([{ id: "a", text: "Call once." }]);
  });

  it("returns no steps for anything but a list", () => {
    expect(readExerciseSteps({ id: "a", text: "x" })).toEqual([]);
    expect(readExerciseSteps(null)).toEqual([]);
  });
});
