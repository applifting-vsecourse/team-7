import type { AnalyticsPeriod } from "./product-analytics";
import type {
  BillingPeriod,
  CancellationReason,
  SharedPageAction,
} from "@/generated/prisma/client";
import { CancellationReason as reasons } from "@/generated/prisma/enums";
import { dayMs, shiftDay } from "@/shared/domain/local-calendar";

type Period = Pick<AnalyticsPeriod, "dayOf" | "from" | "to">;

// Find the first instant of a local day, including days with a DST change
// at midnight. Use the same calendar as the rest of product analytics.
export function periodBounds({ from, to, dayOf }: Period) {
  function firstInstant(day: string) {
    let low = Date.parse(day) - dayMs;
    let high = low + 2 * dayMs;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (dayOf(new Date(middle)) < day) low = middle + 1;
      else high = middle;
    }
    return new Date(low);
  }
  return { gte: firstInstant(from), lt: firstInstant(shiftDay(to, 1)) };
}

type Settlement = {
  paidAt: Date;
  amountCzk: number;
  billingPeriod: BillingPeriod;
  actorHash: string;
};

export function revenueAnalytics(
  { from, to, dayOf }: Period,
  settlements: readonly Settlement[],
  cancellations: readonly { reason: CancellationReason | null }[],
  cancellationTotal: number,
  visits: readonly { type: SharedPageAction }[],
) {
  const months = new Map<string, number>();
  for (let day = from; day <= to; day = shiftDay(day, 1))
    months.set(day.slice(0, 7), 0);
  // Ordered by settlement time, so renewals add revenue but each subscriber
  // contributes only their latest paid plan to the mix.
  const plans = new Map<string, BillingPeriod>();
  for (const payment of settlements) {
    const month = dayOf(payment.paidAt).slice(0, 7);
    months.set(month, months.get(month)! + payment.amountCzk);
    plans.set(payment.actorHash, payment.billingPeriod);
  }
  const yearly = [...plans.values()].filter((plan) => plan === "yearly").length;
  const monthly = plans.size - yearly;
  const counts = new Map<CancellationReason | null, number>();
  for (const { reason } of cancellations)
    counts.set(reason, (counts.get(reason) ?? 0) + 1);
  // Cancellations recorded before reason collection (#196) have no answer.
  counts.set(
    null,
    (counts.get(null) ?? 0) +
      Math.max(0, cancellationTotal - cancellations.length),
  );
  const shared = { opened: 0, clicked: 0, registered: 0 };
  for (const { type } of visits) shared[type]++;
  return {
    months: [...months].map(([month, amountCzk]) => ({ month, amountCzk })),
    yearly,
    monthly,
    yearlyShare: plans.size ? yearly / plans.size : null,
    monthlyShare: plans.size ? monthly / plans.size : null,
    reasons: [...Object.values(reasons), null].map((reason) => ({
      reason,
      count: counts.get(reason) ?? 0,
    })),
    shared,
  };
}
