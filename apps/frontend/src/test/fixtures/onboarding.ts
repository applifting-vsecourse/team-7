import type { z } from "zod";

import type { onboardingSchema } from "@/entities/onboarding/api/onboardingQueryOptions";

type OnboardingInput = z.input<typeof onboardingSchema>;

export const createOnboarding = (
  patch: Partial<OnboardingInput> = {},
): OnboardingInput => ({
  status: "pending",
  step: null,
  cardHidden: false,
  hasDog: false,
  hasDiscipline: false,
  hasWeekPlan: false,
  dogId: null,
  disciplineId: null,
  eventId: null,
  eventStartsAt: null,
  hasGoal: false,
  hasExercise: false,
  ...patch,
});
