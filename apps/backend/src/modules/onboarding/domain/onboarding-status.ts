export const OnboardingStatus = {
  pending: "pending",
  active: "active",
  dismissed: "dismissed",
  completed: "completed",
} as const;

export type OnboardingStatus =
  (typeof OnboardingStatus)[keyof typeof OnboardingStatus];
