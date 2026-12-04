import type { AnalyticsEventRow } from "./product-analytics";
import { describe, expect, it } from "vitest";
import type { AnalyticsEventType } from "@/generated/prisma/client";
import { localDayOf } from "@/shared/domain/local-calendar";
import { featureUsage } from "./feature-usage";

const dayOf = localDayOf("Europe/Prague");
const at = (type: AnalyticsEventType, actorHash: string, iso: string) =>
  ({ type, actorHash, occurredAt: new Date(iso) }) as AnalyticsEventRow;
const period = { from: "2026-11-02", to: "2026-11-15", dayOf };

describe("feature usage", () => {
  it("counts the users of each feature against everyone who acted in the period", () => {
    const result = featureUsage(
      [
        at("result_saved", "u1", "2026-11-03T10:00:00Z"),
        at("clicker_used", "u1", "2026-11-03T10:00:00Z"),
        at("clicker_used", "u1", "2026-11-05T10:00:00Z"),
        at("lesson_scheduled", "u2", "2026-11-04T10:00:00Z"),
        at("lesson_completed", "u2", "2026-11-06T10:00:00Z"),
        at("exercise_scheduled", "u3", "2026-11-04T10:00:00Z"),
        // Outside the period: neither a user of the feature nor acting.
        at("video_uploaded", "u4", "2026-11-20T10:00:00Z"),
      ],
      period,
    );
    expect(result.actingUsers).toBe(3);
    const usage = Object.fromEntries(
      result.features.map((row) => [row.feature, row]),
    );
    expect(usage.clicker).toEqual({
      feature: "clicker",
      users: 1,
      share: 1 / 3,
    });
    // Scheduling and completing a lesson is one user of the feature.
    expect(usage.trainerLesson).toMatchObject({ users: 1 });
    expect(usage.video).toMatchObject({ users: 0, share: 0 });
    // Most used first.
    const users = result.features.map((row) => row.users);
    expect(users).toEqual(users.toSorted((a, b) => b - a));
  });

  it("follows users who registered in the period through their first steps", () => {
    const result = featureUsage(
      [
        at("user_registered", "new1", "2026-11-03T10:00:00Z"),
        at("dog_created", "new1", "2026-11-03T11:00:00Z"),
        at("exercise_scheduled", "new1", "2026-11-04T10:00:00Z"),
        // A step after the period still counts for this period's cohort.
        at("result_saved", "new1", "2026-11-20T10:00:00Z"),
        at("user_registered", "new2", "2026-11-10T10:00:00Z"),
        at("dog_created", "new2", "2026-11-10T11:00:00Z"),
        // An older user's activity is not part of the funnel.
        at("result_saved", "old", "2026-11-05T10:00:00Z"),
      ],
      period,
    );
    expect(result.funnel).toEqual({
      registered: 2,
      addedDog: 2,
      scheduledExercise: 1,
      savedResult: 1,
    });
  });

  it("cannot compute shares when nobody acted", () => {
    const result = featureUsage([], period);
    expect(result.actingUsers).toBe(0);
    expect(result.features.every((row) => row.share === null)).toBe(true);
    expect(result.funnel.registered).toBe(0);
  });
});
