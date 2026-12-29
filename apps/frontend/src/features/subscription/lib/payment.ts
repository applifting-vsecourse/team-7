import { keyFromSelector } from "i18next";
import { z } from "zod";

import type { Subscription } from "@/entities/subscription/api/subscriptionQueryOptions";
import { PLUS_PRICE } from "@/entities/subscription/plans";
import { messageSelectors } from "@/i18n/messages";

export const approvedCard = "4242 4242 4242 4242";
export const declinedCard = "4000 0000 0000 0002";
export const paymentLifetime = 15 * 60 * 1000;

export function validExpiry(value: string, now = new Date()) {
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(value);
  return (
    !!match && new Date(2000 + Number(match[2]), Number(match[1]), 1) > now
  );
}

export const paymentSchema = z.object({
  number: z
    .string()
    .refine(
      (value): boolean => value === approvedCard || value === declinedCard,
      keyFromSelector(messageSelectors.cardInvalid),
    ),
  expiry: z
    .string()
    .refine(
      (value) => validExpiry(value),
      keyFromSelector(messageSelectors.cardExpiry),
    ),
  cvc: z.string().regex(/^\d{3}$/, keyFromSelector(messageSelectors.cardCvc)),
  name: z
    .string()
    .trim()
    .min(1, keyFromSelector(messageSelectors.nameRequired)),
  email: z
    .string()
    .trim()
    .email(keyFromSelector(messageSelectors.emailInvalid)),
  consent: z
    .boolean()
    .refine(
      (value) => value,
      keyFromSelector(messageSelectors.recurringRequired),
    ),
});
export type PaymentFields = z.infer<typeof paymentSchema>;

export function formatCardInput(name: keyof PaymentFields, value: string) {
  const digits = value.replace(/\D/g, "");
  if (name === "number") {
    return digits.slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
  }
  if (name === "expiry") {
    const pasted = /^(\d{1,2})\s*\/\s*(?:20)?(\d{2})$/.exec(value.trim());
    if (pasted?.[1]) return `${pasted[1].padStart(2, "0")}/${pasted[2]}`;
    return digits.slice(0, 4).replace(/^(\d{2})(\d)/, "$1/$2");
  }
  if (name === "cvc") return digits.slice(0, 3);
  return value;
}

// Match the subscription service's UTC month-end clamp, including leap years.
export function paymentOrder(
  subscription: Subscription,
  period: Subscription["billingPeriod"],
  now: Date,
) {
  const trialEnd =
    subscription.trialEndsAt && new Date(subscription.trialEndsAt);
  const start =
    subscription.status === "pastDue" && subscription.paidUntil
      ? new Date(subscription.paidUntil)
      : subscription.status === "trial" && trialEnd && trialEnd > now
        ? trialEnd
        : now;
  const renewal = new Date(start);
  renewal.setUTCMonth(start.getUTCMonth() + (period === "monthly" ? 1 : 12), 1);
  const endOfMonth = new Date(renewal);
  endOfMonth.setUTCMonth(renewal.getUTCMonth() + 1, 0);
  renewal.setUTCDate(Math.min(start.getUTCDate(), endOfMonth.getUTCDate()));
  // Receipts use the previous Prague calendar day, even across DST.
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(renewal);
  const part = (type: "year" | "month" | "day") =>
    Number(parts.find((item) => item.type === type)?.value);
  const end = new Date(
    Date.UTC(part("year"), part("month") - 1, part("day") - 1),
  );
  const price = PLUS_PRICE[period];
  const net = Math.round((price * 100) / 1.21) / 100;
  return {
    period,
    start,
    renewal,
    end,
    price,
    net,
    vat: price - net,
    expires: now.getTime() + paymentLifetime,
    id: `TL-${now.getFullYear()}-${String(now.getTime()).slice(-6)}`,
  };
}
export type PaymentOrder = ReturnType<typeof paymentOrder>;
