import { describe, expect, it } from "vitest";
import type { AnalyticsEventType } from "@/generated/prisma/client";
import { localDayOf } from "@/shared/domain/local-calendar";
import {
  type AnalyticsEventRow,
  productAnalytics,
  weekStartOf,
} from "./product-analytics";

const dayOf = localDayOf("Europe/Prague");
const at = (type: AnalyticsEventType, actorHash: string, iso: string) =>
  ({ type, actorHash, occurredAt: new Date(iso) }) as AnalyticsEventRow;

// Week A starts Monday 2 Nov 2026, week B on 9 Nov.
const period = {
  from: "2026-11-02",
  to: "2026-11-15",
  today: "2026-12-04",
  dayOf,
};

describe("product analytics", () => {
  it("finds the Monday of a week", () => {
    expect(weekStartOf("2026-11-02")).toBe("2026-11-02");
    expect(weekStartOf("2026-11-08")).toBe("2026-11-02");
    expect(weekStartOf("2026-11-09")).toBe("2026-11-09");
  });

  it("counts activity A=2, B=1 and 50 % retention from A to B (issue #39)", () => {
    const result = productAnalytics(
      [
        at("result_saved", "u1", "2026-11-03T10:00:00Z"),
        at("result_saved", "u1", "2026-11-04T10:00:00Z"),
        at("result_saved", "u2", "2026-11-05T10:00:00Z"),
        at("result_saved", "u1", "2026-11-10T10:00:00Z"),
        // Other activity does not make a user active.
        at("dog_created", "u2", "2026-11-11T10:00:00Z"),
      ],
      period,
    );
    expect(result.activeUsers).toBe(2);
    expect(result.weeks).toEqual([
      {
        weekStart: "2026-11-02",
        activeUsers: 2,
        retainedNextWeek: 1,
        retention: 0.5,
      },
      {
        weekStart: "2026-11-09",
        activeUsers: 1,
        retainedNextWeek: 0,
        retention: 0,
      },
    ]);
    expect(result.retention).toBeCloseTo(1 / 3);
  });

  it("converts 50 % of two trials with one later payment and counts one cancellation", () => {
    const result = productAnalytics(
      [
        at("trial_started", "u1", "2026-11-02T10:00:00Z"),
        at("trial_started", "u2", "2026-11-03T10:00:00Z"),
        // Paid after the period still converts the trial.
        at("subscription_paid", "u1", "2026-11-20T10:00:00Z"),
        // A payment before the trial does not.
        at("subscription_paid", "u2", "2026-10-01T10:00:00Z"),
        at("subscription_cancelled", "u1", "2026-11-12T10:00:00Z"),
        at("subscription_cancelled", "u1", "2026-11-20T10:00:00Z"),
      ],
      period,
    );
    expect(result).toMatchObject({
      trials: 2,
      convertedTrials: 1,
      trialConversion: 0.5,
      cancellations: 1,
    });
  });

  it("reports zeros and cannot-compute ratios for an empty period", () => {
    const result = productAnalytics([], period);
    expect(result).toMatchObject({
      activeUsers: 0,
      retention: null,
      trials: 0,
      trialConversion: null,
      cancellations: 0,
    });
    expect(result.weeks.map((week) => week.retention)).toEqual([null, null]);
  });

  it("waits for the following week to end before computing retention", () => {
    const result = productAnalytics(
      [at("result_saved", "u1", "2026-11-03T10:00:00Z")],
      { ...period, today: "2026-11-12" },
    );
    expect(result.weeks[0]).toMatchObject({
      activeUsers: 1,
      retainedNextWeek: null,
      retention: null,
    });
    expect(result.retention).toBeNull();
  });

  it("assigns events to days in the viewer time zone", () => {
    // 23:30 UTC on Sunday 1 Nov is already Monday 2 Nov in Prague.
    const result = productAnalytics(
      [at("result_saved", "u1", "2026-11-01T23:30:00Z")],
      period,
    );
    expect(result.activeUsers).toBe(1);
    expect(result.weeks[0]!.activeUsers).toBe(1);
  });
});
