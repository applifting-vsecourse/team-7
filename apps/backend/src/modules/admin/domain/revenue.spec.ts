import { expect, it } from "vitest";
import { localDayOf } from "@/shared/domain/local-calendar";
import { periodBounds, revenueAnalytics } from "./revenue";

const period = {
  from: "2026-03-29",
  to: "2026-05-01",
  dayOf: localDayOf("Europe/Prague"),
};

it("bounds a 23-hour local day at both midnights", () => {
  expect(periodBounds({ ...period, to: period.from })).toEqual({
    gte: new Date("2026-03-28T23:00Z"),
    lt: new Date("2026-03-29T22:00Z"),
  });
});

it("counts every settlement by local month but each subscriber once", () => {
  const data = revenueAnalytics(
    period,
    [
      {
        paidAt: new Date("2026-03-29T00:00Z"),
        actorHash: "a",
        billingPeriod: "monthly",
        amountCzk: 69,
      },
      {
        paidAt: new Date("2026-03-31T22:00Z"),
        actorHash: "b",
        billingPeriod: "monthly",
        amountCzk: 69,
      },
      {
        paidAt: new Date("2026-04-29T00:00Z"),
        actorHash: "a",
        billingPeriod: "yearly",
        amountCzk: 490,
      },
    ],
    [{ reason: null }, { reason: "other" }, { reason: "other" }],
    4,
    [
      { type: "opened" },
      { type: "opened" },
      { type: "clicked" },
      { type: "registered" },
    ],
  );
  expect(data).toMatchObject({
    months: [
      { month: "2026-03", amountCzk: 69 },
      { month: "2026-04", amountCzk: 559 },
      { month: "2026-05", amountCzk: 0 },
    ],
    yearly: 1,
    monthly: 1,
    yearlyShare: 0.5,
    monthlyShare: 0.5,
    shared: { opened: 2, clicked: 1, registered: 1 },
  });
  expect(data.reasons).toContainEqual({ reason: null, count: 2 });
  expect(data.reasons).toContainEqual({ reason: "other", count: 2 });
});

it("leaves zero-denominator shares undefined in an empty period", () => {
  const data = revenueAnalytics(period, [], [], 0, []);
  expect(data).toMatchObject({
    yearly: 0,
    monthly: 0,
    monthlyShare: null,
    yearlyShare: null,
    shared: { opened: 0, clicked: 0, registered: 0 },
  });
  expect(data.months.every((row) => row.amountCzk === 0)).toBe(true);
  expect(data.reasons.every((row) => row.count === 0)).toBe(true);
});
