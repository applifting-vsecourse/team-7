/**
 * Plan terms shown before and after sign-up: the landing pricing and the
 * in-app Plus offer read them from here so the prices never drift apart.
 * The limits mirror the backend's `subscription.constants.ts`; signed-in screens
 * take the live limits from the subscription API instead.
 */
export const PLUS_PRICE = { monthly: 69, yearly: 490 } as const;
export const TRIAL_DAYS = 14;
export const FREE_DOG_LIMIT = 1;
export const FREE_GOAL_LIMIT = 2;
export const PLUS_DOG_LIMIT = 5;

const monthlyPerYear = PLUS_PRICE.monthly * 12;
const yearlySaving = monthlyPerYear - PLUS_PRICE.yearly;

/** Interpolation values for the translated price and trial strings. */
export const planValues = {
  monthly: PLUS_PRICE.monthly,
  yearly: PLUS_PRICE.yearly,
  monthlyPerYear,
  yearlyPerMonth: Math.round(PLUS_PRICE.yearly / 12),
  yearlySaving,
  savingPercent: Math.round((yearlySaving / monthlyPerYear) * 100),
  trialDays: TRIAL_DAYS,
} as const;
