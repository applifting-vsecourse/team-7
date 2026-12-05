import type { Prisma } from "@/generated/prisma/client";

export type ExerciseStep = { id: string; text: string };

/** Keep surviving step IDs when text or order changes; discard blank rows. */
export function exerciseSteps(steps: ExerciseStep[] | undefined) {
  return steps
    ?.map(({ id, text }) => ({ id, text: text.trim() }))
    .filter(({ text }) => text.length > 0);
}

/**
 * Steps as stored (JSONB), reduced to `{ id, text }`: anything else in the
 * column, or a value that isn't a list, never reaches a response.
 */
export function readExerciseSteps(value: Prisma.JsonValue): ExerciseStep[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((step) =>
    step !== null &&
    typeof step === "object" &&
    !Array.isArray(step) &&
    typeof step.id === "string" &&
    typeof step.text === "string"
      ? [{ id: step.id, text: step.text }]
      : [],
  );
}
