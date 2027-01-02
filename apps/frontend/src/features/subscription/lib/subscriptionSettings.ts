import type { TFunction } from "i18next";

import type { Subscription } from "@/entities/subscription/api/subscriptionQueryOptions";
import { planValues } from "@/entities/subscription/plans";

export function subscriptionDate(value: string | null, language: string) {
  return value
    ? new Intl.DateTimeFormat(language, {
        timeZone: "Europe/Prague",
        day: "numeric",
        month: "numeric",
        year: "numeric",
      }).format(new Date(value))
    : "";
}

export function planLabel(s: Subscription, t: TFunction) {
  if (s.status === "free") return t(($) => $.subscription.free);
  return s.billingPeriod === "monthly"
    ? t(($) => $.subscription.plusMonthly, planValues)
    : t(($) => $.subscription.plus, planValues);
}

export function subscriptionSummaryRows(
  s: Subscription,
  t: TFunction,
  language: string,
) {
  const date = (value: string | null) => subscriptionDate(value, language);
  const cancelled = s.status === "cancelled";
  const pastDue = s.status === "pastDue";
  const free = s.status === "free";
  const trial = s.status === "trial";
  const dogUsage = [
    t(($) => $.subscription.dogs),
    t(($) => $.subscription.usage, { count: s.dogs, limit: s.dogLimit }),
  ];
  const rows = [
    ...(free ? [] : [[t(($) => $.subscription.plan), planLabel(s, t)]]),
    ...(free
      ? [
          dogUsage,
          [
            t(($) => $.subscription.goals),
            t(($) => $.subscription.usage, {
              count: s.goals,
              limit: s.goalLimit,
            }),
          ],
        ]
      : trial
        ? [
            [t(($) => $.subscription.trialUntil), date(s.trialEndsAt)],
            [
              t(($) => $.subscription.afterwards),
              t(($) => $.subscription.freeAfterTrial),
            ],
            dogUsage,
          ]
        : [
            [
              cancelled
                ? t(($) => $.subscription.validUntil)
                : pastDue
                  ? t(($) => $.subscription.retryPayment)
                  : t(($) => $.subscription.nextPayment),
              date(pastDue ? s.retryAt : s.paidUntil),
            ],
            ...(!cancelled
              ? [
                  [
                    t(($) => $.subscription.card),
                    t(($) => $.subscription.mockCard, { last4: s.cardLast4 }),
                  ],
                ]
              : []),
            ...(s.isPlus ? [dogUsage] : []),
          ]),
  ];
  return rows;
}
