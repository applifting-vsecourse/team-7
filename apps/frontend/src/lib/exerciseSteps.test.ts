import { afterEach, expect, it, vi } from "vitest";

import { exerciseStepSchema, newStepId } from "./exerciseSteps";

afterEach(() => vi.unstubAllGlobals());

it("creates valid step IDs outside a secure context", () => {
  vi.stubGlobal("crypto", {
    getRandomValues: crypto.getRandomValues.bind(crypto),
  });
  const id = newStepId();
  expect(exerciseStepSchema.parse({ id, text: "" }).id).toBe(id);
  expect(newStepId()).not.toBe(id);
});
