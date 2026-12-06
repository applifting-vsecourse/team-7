import { describe, expect, it } from "vitest";

import { MAX_CHECKLISTS, withCheckedSteps } from "./checkedSteps";

describe("checked steps storage", () => {
  it("keeps checked IDs in step order and moves the checklist to the end", () => {
    const result = withCheckedSteps(
      { "u:a": ["s1"], "u:b": ["s2"] },
      "u:a",
      ["s1", "s2", "s3"],
      new Set(["s3", "s1"]),
    );
    expect(result).toEqual({ "u:b": ["s2"], "u:a": ["s1", "s3"] });
    expect(Object.keys(result)).toEqual(["u:b", "u:a"]);
  });

  it("drops IDs of removed steps and the whole checklist once nothing is checked", () => {
    expect(
      withCheckedSteps({ "u:a": ["gone"] }, "u:a", ["s1"], new Set(["gone"])),
    ).toEqual({});
  });

  it("forgets the oldest checklists beyond the limit", () => {
    const full = Object.fromEntries(
      Array.from({ length: MAX_CHECKLISTS }, (_, i) => [`u:${i}`, ["s"]]),
    );
    const result = withCheckedSteps(full, "u:new", ["s"], new Set(["s"]));
    expect(Object.keys(result)).toHaveLength(MAX_CHECKLISTS);
    expect(result).not.toHaveProperty("u:0");
    expect(result["u:new"]).toEqual(["s"]);
  });
});
