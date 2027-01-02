import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { dogExerciseDetailSchema } from "@/entities/dog/api/dogExerciseQueryOptions";
import { dogProfileKey } from "@/entities/dog/api/dogProfileQueryOptions";
import {
  exerciseStatusSchema,
  goalStatusSchema,
} from "@/entities/dog/schemas/statusSchema";
import { api } from "@/lib/api-client";
import { apiUrl } from "@/lib/api-url";

const shareSchema = z.object({ token: z.string(), createdAt: z.string() });
export type DogShare = z.infer<typeof shareSchema>;

/** The owner's link for one dog; null while the dog isn't shared. */
export const dogShareQueryOptions = (
  userId: string | undefined,
  dogId: string,
) =>
  queryOptions({
    queryKey: [...dogProfileKey(userId), dogId, "share"],
    enabled: Boolean(userId && dogId),
    queryFn: async ({ signal }) =>
      z
        .object({ share: shareSchema.nullable() })
        .parse(
          await api
            .get(`dogs/${encodeURIComponent(dogId)}/share`, { signal })
            .json(),
        ).share,
  });

export const createDogShare = async (dogId: string) =>
  shareSchema.parse(
    await api.post(`dogs/${encodeURIComponent(dogId)}/share`).json(),
  );

export const revokeDogShare = (dogId: string) =>
  api.delete(`dogs/${encodeURIComponent(dogId)}/share`);

export const sharePath = (token: string) => `/s/${encodeURIComponent(token)}`;

const lastTrainingSchema = z.object({
  completedAt: z.string(),
  rating: z.number().nullable(),
  successfulAttempts: z.number().nullable(),
  totalAttempts: z.number().nullable(),
  note: z.string().nullable(),
});

const sharedExerciseSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: exerciseStatusSchema,
  lastTraining: lastTrainingSchema.nullable(),
});

const sharedGoalSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: goalStatusSchema,
  exercises: z.array(sharedExerciseSchema),
});

const sharedDisciplineSchema = z.object({
  id: z.string(),
  name: z.string(),
  goalCount: z.number(),
  completedGoalCount: z.number(),
  averageRating: z.number().nullable(),
  goals: z.array(sharedGoalSchema),
});

const sharedDogSchema = z.object({
  viewer: z.object({ isOwner: z.boolean(), dogId: z.string().nullable() }),
  handler: z.object({ name: z.string() }),
  dog: z.object({
    name: z.string(),
    breed: z.string().nullable(),
    birthDate: z.string().nullable(),
    avatarVersion: z.string().nullable(),
  }),
  stats: z.object({
    disciplineCount: z.number(),
    goalCount: z.number(),
    completedGoalCount: z.number(),
    averageRating: z.number().nullable(),
  }),
  disciplines: z.array(sharedDisciplineSchema),
});
export type SharedDog = z.infer<typeof sharedDogSchema>;
export type SharedDiscipline = z.infer<typeof sharedDisciplineSchema>;
export type SharedGoal = z.infer<typeof sharedGoalSchema>;
export type SharedExercise = z.infer<typeof sharedExerciseSchema>;

export const sharedKey = (token: string) => ["shared", token] as const;

const sharedPath = (token: string) => `shared/${encodeURIComponent(token)}`;

// The viewer block depends on who is signed in, so the key carries the user.
// Pass `sessionPending` so the summary is fetched once, for the right viewer.
export const sharedDogQueryOptions = (
  token: string,
  userId: string | undefined,
  sessionPending = false,
) =>
  queryOptions({
    queryKey: [...sharedKey(token), userId ?? null],
    enabled: !sessionPending,
    queryFn: async ({ signal }) =>
      sharedDogSchema.parse(
        await api.get(sharedPath(token), { signal }).json(),
      ),
  });

export const sharedExerciseQueryOptions = (token: string, exerciseId: string) =>
  queryOptions({
    queryKey: [...sharedKey(token), "exercise", exerciseId],
    queryFn: async ({ signal }) =>
      dogExerciseDetailSchema.parse(
        await api
          .get(
            `${sharedPath(token)}/exercises/${encodeURIComponent(exerciseId)}`,
            { signal },
          )
          .json(),
      ),
  });

export function sharedAvatarUrl(
  token: string,
  avatarVersion: string | null,
): string | undefined {
  if (!avatarVersion) return undefined;
  const url = apiUrl(`${sharedPath(token)}/avatar`);
  url.searchParams.set("v", avatarVersion);
  return url.href;
}

export async function recordVisit({
  token,
  action,
}: {
  token: string;
  action: "opened" | "clicked";
}) {
  return z.literal(true).parse(
    await api
      .post(`${sharedPath(token)}/visits/${action}`, {
        keepalive: true,
        referrerPolicy: "no-referrer",
        timeout: 3000,
      })
      .json(),
  );
}
