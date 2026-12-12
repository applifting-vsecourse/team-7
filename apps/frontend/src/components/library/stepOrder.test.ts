import { describe, expect, it } from "vitest";

import { stepDropIndex } from "./stepOrder";

describe("step drop index", () => {
  it.each([
    // [from, target, position, expected] in a list of four steps
    [0, 2, "before", 1],
    [0, 2, "after", 2],
    [0, 3, "after", 3],
    [3, 0, "before", 0],
    [3, 0, "after", 1],
    [2, 1, "after", 2],
    [1, 1, "before", 1],
  ] as const)(
    "step %i dropped on step %i (%s) lands at %i",
    (from, target, position, expected) => {
      expect(stepDropIndex(from, target, position, 4)).toBe(expected);
    },
  );
});
