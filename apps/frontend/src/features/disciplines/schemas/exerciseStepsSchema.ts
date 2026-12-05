import { keyFromSelector } from "i18next";
import { z } from "zod";

import { messageSelectors } from "@/i18n/messages";

export const MAX_STEPS = 30;
export const MAX_STEP_LENGTH = 300;

export const exerciseStepSchema = z.object({
  id: z.uuid(),
  text: z
    .string()
    .trim()
    .max(MAX_STEP_LENGTH, keyFromSelector(messageSelectors.stepTooLong)),
});

export const exerciseStepsSchema = z
  .array(exerciseStepSchema)
  .max(MAX_STEPS, keyFromSelector(messageSelectors.stepsTooMany))
  .refine((steps) => new Set(steps.map(({ id }) => id)).size === steps.length)
  .transform((steps) => steps.filter(({ text }) => text.length > 0));

export type ExerciseStep = z.infer<typeof exerciseStepSchema>;
