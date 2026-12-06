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

/** randomUUID exists only in secure contexts (not http://<LAN IP> on a phone). */
export const newStepId = (): string =>
  typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
        (
          Number(c) ^
          (crypto.getRandomValues(new Uint8Array(1))[0]! &
            (15 >> (Number(c) / 4)))
        ).toString(16),
      );

export type ExerciseStep = z.infer<typeof exerciseStepSchema>;
