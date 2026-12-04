import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api-client";

import { exerciseStepSchema } from "@/features/disciplines/schemas/exerciseStepsSchema";
import {
  exerciseStatusSchema,
  goalStatusSchema,
} from "@/features/dogs/schemas/statusSchema";

export const planningExerciseSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: exerciseStatusSchema,
  goalId: z.string(),
  goalName: z.string(),
  goalStatus: goalStatusSchema,
  disciplineId: z.string(),
  disciplineName: z.string(),
});
export type PlanningExercise = z.infer<typeof planningExerciseSchema>;
export const eventSchema = z.object({
  id: z.string(),
  // A lesson with a trainer (#70) has a dog and a time only: no exercise or result.
  kind: z.enum(["exercise", "lesson"]),
  seriesId: z.string().nullable().optional(),
  series: z
    .object({
      days: z.array(z.number()),
      endType: z.enum(["weeks", "date"]),
      weeks: z.number(),
      until: z.string(),
      timeZone: z.string(),
    })
    .nullable()
    .optional(),
  seriesRemainingCount: z.number().optional(),
  seriesLastAt: z.string().nullable().optional(),
  dogId: z.string(),
  startsAt: z.string(),
  durationMinutes: z.number(),
  rating: z.number().nullable(),
  successfulAttempts: z.number().nullable().optional(),
  totalAttempts: z.number().nullable().optional(),
  elapsedSeconds: z.number().nullable().optional(),
  note: z.string().nullable(),
  completedAt: z.string().nullable(),
  // The exercise or its goal is paused for this dog.
  paused: z.boolean(),
  // At least one video that plays or is still processing.
  hasVideo: z.boolean(),
  dog: z.object({
    id: z.string(),
    name: z.string(),
    avatarVersion: z.string().nullable(),
  }),
  exercise: z
    .object({
      id: z.string(),
      name: z.string(),
      procedure: z.string().nullable(),
      steps: z.array(exerciseStepSchema).optional(),
      goal: z.object({
        id: z.string(),
        name: z.string(),
        discipline: z.object({ id: z.string(), name: z.string() }),
      }),
    })
    .nullable(),
});
export type ScheduledEvent = z.infer<typeof eventSchema>;

export const eventsKey = (userId: string | undefined) =>
  ["events", userId] as const;
export const eventsQueryOptions = (
  userId: string | undefined,
  range: { from: string; to: string },
) =>
  queryOptions({
    queryKey: [...eventsKey(userId), range],
    enabled: Boolean(userId),
    queryFn: async ({ signal }) =>
      z
        .array(eventSchema)
        .parse(await api.get("events", { signal, searchParams: range }).json()),
  });
export const planningExercisesKey = (
  userId: string | undefined,
  dogId?: string,
) =>
  dogId
    ? (["planningExercises", userId, dogId] as const)
    : (["planningExercises", userId] as const);
export const planningExercisesQueryOptions = (
  userId: string | undefined,
  dogId: string,
) =>
  queryOptions({
    queryKey: planningExercisesKey(userId, dogId),
    enabled: Boolean(userId && dogId),
    queryFn: async ({ signal }) =>
      z.array(planningExerciseSchema).parse(
        await api
          .get(`events/dogs/${encodeURIComponent(dogId)}/exercises`, {
            signal,
          })
          .json(),
      ),
  });
