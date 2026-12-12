import { describe, expect, it } from "vitest";

import { dogSchema } from "./dogsQueryOptions";

describe("dogSchema", () => {
  it("accepts a dog locked on Free, which comes without its details", () => {
    expect(
      dogSchema.parse({
        id: "dog-1",
        name: "Rex",
        avatarVersion: null,
        locked: true,
      }),
    ).toEqual({ id: "dog-1", name: "Rex", avatarVersion: null, locked: true });
  });

  it("rejects a dog whose name the API renamed", () => {
    expect(() => dogSchema.parse({ id: "dog-1", dogName: "Rex" })).toThrow();
  });
});
