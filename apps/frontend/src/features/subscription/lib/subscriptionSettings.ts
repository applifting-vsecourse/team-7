import type { TFunction } from "i18next";

import type { Subscription } from "@/entities/subscription/api/subscriptionQueryOptions";
import { planValues } from "@/entities/subscription/plans";

export function subscriptionDate(value: string | null, language: string) {
  return value
    ? new Intl.DateTimeFormat(language, {
        day: "numeric",
        month: "numeric",
        year: "numeric",
      }).format(new Date(value))
    : "";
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
    [
      t(($) => $.subscription.plan),
      free
        ? t(($) => $.subscription.free)
        : s.billingPeriod === "monthly"
          ? t(($) => $.subscription.plusMonthly, planValues)
          : t(($) => $.subscription.plus, planValues),
    ],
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
