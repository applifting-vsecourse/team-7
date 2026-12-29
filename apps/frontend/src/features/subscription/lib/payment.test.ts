import { describe, expect, it } from "vitest";

import {
  createFreeSubscription,
  createPlusSubscription,
} from "@/test/fixtures/subscription";

import {
  paymentOrder,
  validExpiry,
  formatCardInput,
  paymentSchema,
} from "./payment";

describe("mock checkout", () => {
  it("prices the paid year after the trial, including VAT and a leap-day clamp", () => {
    const now = new Date("2028-02-20T12:00:00Z");
    const order = paymentOrder(
      createPlusSubscription({
        status: "trial",
        trialEndsAt: "2028-02-29T12:00:00Z",
      }),
      "yearly",
      now,
    );
    expect(order.start.toISOString()).toBe("2028-02-29T12:00:00.000Z");
    expect(order.renewal.toISOString()).toBe("2029-02-28T12:00:00.000Z");
    expect(order.price).toBe(490);
    expect(order.net).toBe(404.96);
    expect(order.vat).toBeCloseTo(85.04);
    expect(order.expires - now.getTime()).toBe(900000);
  });
  it("settles an overdue renewal from the original deadline", () => {
    const order = paymentOrder(
      createPlusSubscription({
        status: "pastDue",
        paidUntil: "2026-12-25T12:00:00Z",
      }),
      "monthly",
      new Date("2026-12-29T12:00:00Z"),
    );
    expect(order.start.toISOString()).toBe("2026-12-25T12:00:00.000Z");
    expect(order.renewal.toISOString()).toBe("2027-01-25T12:00:00.000Z");
    expect(order.end.toISOString().slice(0, 10)).toBe("2027-01-24");
  });

  it("uses the inclusive Prague date across the spring clock change", () => {
    const order = paymentOrder(
      createFreeSubscription(),
      "yearly",
      new Date("2026-03-28T22:30:00Z"),
    );
    expect(order.end.toISOString().slice(0, 10)).toBe("2027-03-28");
  });

  it("clamps monthly renewals and ignores expired trials", () => {
    const now = new Date("2027-01-31T12:00:00Z");
    const order = paymentOrder(
      createFreeSubscription({ trialEndsAt: "2026-01-01T12:00:00Z" }),
      "monthly",
      now,
    );
    expect(order.start).toEqual(now);
    expect(order.price).toBe(69);
    expect(order.renewal.toISOString()).toBe("2027-02-28T12:00:00.000Z");
  });
  it.each([
    ["12/2027", "12/27"],
    ["1/27", "01/27"],
    ["1/2027", "01/27"],
    ["1227", "12/27"],
  ])("formats expiry %s as %s", (input, expected) => {
    expect(formatCardInput("expiry", input)).toBe(expected);
  });
  it("accepts the current month through its last day", () => {
    const now = new Date(2027, 0, 31);
    expect(validExpiry("01/27", now)).toBe(true);
    expect(validExpiry("12/26", now)).toBe(false);
    expect(validExpiry("13/27", now)).toBe(false);
  });
  it("accepts only test numbers and requires explicit consent", () => {
    const data = {
      number: formatCardInput("number", "4242424242424242"),
      expiry: "12/99",
      name: "Test",
      email: "test@example.com",
      cvc: "123",
      consent: true,
    };
    expect(paymentSchema.safeParse(data).success).toBe(true);
    for (const invalid of [
      { number: "4242 4242 4242 4241" },
      { consent: false },
      { cvc: "12" },
      { name: " " },
      { email: "invalid" },
    ]) {
      expect(paymentSchema.safeParse({ ...data, ...invalid }).success).toBe(
        false,
      );
    }
  });
});
