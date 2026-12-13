import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import {
  applySubscription,
  type Subscription,
  subscriptionQueryOptions,
} from "./subscriptionQueryOptions";

describe("applySubscription", () => {
  it("stores the new plan and invalidates only plan-gated queries", async () => {
    const client = new QueryClient();
    const keys = [
      ["dogs", "u1"],
      ["events", "u1", "overview"],
      ["planningExercises", "u1", "dog-1"],
      ["sessionVideos", "u1", "dog", "session"],
      ["catalog", "cs"],
      ["userSettings", "u1"],
      ["dogs", "u2"],
    ];
    for (const key of keys) client.setQueryData(key, {});
    const data = { status: "trial" } as Subscription;

    await applySubscription(client, "u1", data);

    expect(client.getQueryData(subscriptionQueryOptions("u1").queryKey)).toBe(
      data,
    );
    const invalidated = keys.map(
      (key) => client.getQueryState(key)?.isInvalidated,
    );
    expect(invalidated).toEqual([true, true, true, true, false, false, false]);
  });
});
