export const subscriptionActions = [
  "trial",
  "pay",
  "failPayment",
  "cancel",
  "resume",
  "changeCard",
] as const;
export type SubscriptionAction = (typeof subscriptionActions)[number];

export const subscriptionStatuses = [
  "free",
  "trial",
  "active",
  "cancelled",
  "pastDue",
] as const;
export type SubscriptionStatus = (typeof subscriptionStatuses)[number];

// Reasons offered when cancelling Plus (#196, Figma S11a), in display order.
export const cancellationReasons = [
  "too_expensive",
  "free_is_enough",
  "training_less",
  "missing_feature",
  "not_working",
  "other",
] as const;
export type CancellationReason = (typeof cancellationReasons)[number];
// Only these reasons take a free-text detail (Figma S11b, S11c).
export const reasonsWithDetail: readonly CancellationReason[] = [
  "missing_feature",
  "other",
];
export const CANCELLATION_DETAIL_MAX = 300;
