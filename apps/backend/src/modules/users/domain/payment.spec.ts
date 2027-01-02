import { describe, expect, it } from "vitest";
import { paymentDates, paymentPeriod } from "./payment";

describe("Plus billing periods", () => {
  it.each([
    ["monthly", "2027-01-31", "2027-02-28", 69],
    ["monthly", "2028-01-31", "2028-02-29", 69],
    ["yearly", "2028-02-29", "2029-02-28", 490],
    ["yearly", "2027-03-05", "2028-03-05", 490],
  ] as const)(
    "clamps %s coverage starting %s",
    (billingPeriod, from, until, amountCzk) => {
      const start = new Date(from);
      expect(paymentPeriod(start, billingPeriod)).toEqual({
        periodStart: new Date(from),
        periodEnd: new Date(until),
        amountCzk,
        billingPeriod,
      });
    },
  );
  it("uses Prague calendar days and excludes the next billing day across DST", () => {
    expect(
      paymentDates(
        new Date("2027-03-10T23:30Z"),
        new Date("2027-03-31T22:00Z"),
        new Date("2027-04-30T22:00Z"),
      ),
    ).toEqual({
      date: "2027-03-11",
      from: "2027-04-01",
      through: "2027-04-30",
    });
  });
});
