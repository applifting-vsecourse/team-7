import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api-client";
import { exerciseStepSchema } from "@/lib/exerciseSteps";

const dogRefSchema = z.object({ id: z.string(), name: z.string() });
export type DogRef = z.infer<typeof dogRefSchema>;

const disciplineSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  /** Catalog category key (#14); null for a discipline without one. */
  category: z.string().nullable(),
  /** Source discipline in the catalog; null for the handler's own. */
  catalogKey: z.string().nullable(),
  goalCount: z.number(),
  exerciseCount: z.number(),
  dogs: z.array(dogRefSchema),
});
export type DisciplineSummary = z.infer<typeof disciplineSummarySchema>;

const exerciseSchema = z.object({
  id: z.string(),
  name: z.string(),
  procedure: z.string().nullable(),
  // JSONB on the server, so parsed here: the step editor's field array
  // would otherwise break at runtime on anything but a list.
  steps: z.array(exerciseStepSchema).optional(),
  dogCount: z.number(),
});
export type Exercise = z.infer<typeof exerciseSchema>;

const goalSchema = z.object({
  id: z.string(),
  name: z.string(),
  criterion: z.string().nullable(),
  exercises: z.array(exerciseSchema),
  dogs: z.array(dogRefSchema),
  // Includes dogs locked on Free (hidden from `dogs`): delete warnings count them.
  dogCount: z.number(),
});
export type Goal = z.infer<typeof goalSchema>;

const disciplineDogSchema = dogRefSchema.extend({
  goalCount: z.number(),
  completedGoalCount: z.number(),
  exerciseCount: z.number(),
});
export type DisciplineDog = z.infer<typeof disciplineDogSchema>;

export const disciplineDetailSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  category: z.string().nullable(),
  catalogKey: z.string().nullable(),
  goals: z.array(goalSchema),
  dogs: z.array(disciplineDogSchema),
  dogCount: z.number(),
});
export type DisciplineDetail = z.infer<typeof disciplineDetailSchema>;

/** What a library create or update answers with, as far as the client uses it. */
export const savedItemSchema = z.object({ id: z.string() });

// Every library mutation invalidates this prefix: lists and details share it.
export const disciplinesKey = (userId: string | undefined) =>
  ["disciplines", userId] as const;

export const disciplinesQueryOptions = (userId: string | undefined) =>
  queryOptions({
    queryKey: [...disciplinesKey(userId), "list"],
    queryFn: async ({ signal }) =>
      z
        .array(disciplineSummarySchema)
        .parse(await api.get("disciplines", { signal }).json()),
    enabled: Boolean(userId),
  });

export const disciplineQueryOptions = (
  userId: string | undefined,
  disciplineId: string,
) =>
  queryOptions({
    queryKey: [...disciplinesKey(userId), "detail", disciplineId],
    queryFn: async ({ signal }) =>
      disciplineDetailSchema.parse(
        await api
          .get(`disciplines/${encodeURIComponent(disciplineId)}`, { signal })
          .json(),
      ),
    enabled: Boolean(userId && disciplineId),
  });
