import type { BillingPeriod } from "@/generated/prisma/client";
import { localDayOf, shiftDay } from "@/shared/domain/local-calendar";

const prices = { monthly: 69, yearly: 490 } as const;

export function paymentPeriod(periodStart: Date, billingPeriod: BillingPeriod) {
  // Keep the UTC billing time and clamp the day to the target month.
  const periodEnd = new Date(periodStart);
  periodEnd.setUTCDate(1);
  periodEnd.setUTCMonth(
    periodEnd.getUTCMonth() + (billingPeriod === "monthly" ? 1 : 12),
  );
  const lastDay = new Date(
    Date.UTC(periodEnd.getUTCFullYear(), periodEnd.getUTCMonth() + 1, 0),
  ).getUTCDate();
  periodEnd.setUTCDate(Math.min(periodStart.getUTCDate(), lastDay));
  return {
    periodStart,
    periodEnd,
    billingPeriod,
    amountCzk: prices[billingPeriod],
  };
}

const day = localDayOf("Europe/Prague");

// Both the receipt and the history show inclusive calendar dates.
export function paymentDates(date: Date, start: Date, end: Date) {
  return { date: day(date), from: day(start), through: shiftDay(day(end), -1) };
}
