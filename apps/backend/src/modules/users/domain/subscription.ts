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
