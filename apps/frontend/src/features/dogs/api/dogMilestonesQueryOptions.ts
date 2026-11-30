import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api-client";

import { dogProfileKey } from "./dogProfileQueryOptions";

const milestoneSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("trainings"),
    count: z.number(),
    reachedAt: z.string(),
  }),
  z.object({
    kind: z.literal("goal"),
    goal: z.object({ id: z.string(), name: z.string() }),
    reachedAt: z.string(),
  }),
  z.object({
    kind: z.literal("anniversary"),
    months: z.number(),
    reachedAt: z.string(),
  }),
]);
export type DogMilestone = z.infer<typeof milestoneSchema>;

const dogMilestonesSchema = z.object({
  items: z.array(milestoneSchema),
  next: z.object({ count: z.number(), remaining: z.number() }),
});
export type DogMilestones = z.infer<typeof dogMilestonesSchema>;

/** US-009. Keyed under the profile, so every profile invalidation refreshes it. */
export const dogMilestonesQueryOptions = (
  userId: string | undefined,
  dogId: string,
) =>
  queryOptions({
    queryKey: [...dogProfileKey(userId), dogId, "milestones"],
    queryFn: async ({ signal }) =>
      dogMilestonesSchema.parse(
        await api
          .get(`dogs/${encodeURIComponent(dogId)}/milestones`, { signal })
          .json(),
      ),
    enabled: Boolean(userId),
  });
