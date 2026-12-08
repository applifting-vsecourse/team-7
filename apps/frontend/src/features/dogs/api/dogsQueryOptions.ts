import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api-client";

// A dog locked on Free comes as { id, name, avatarVersion, locked } only
// (plus archivedAt in the archive), so the details are optional.
export const dogSchema = z.object({
  id: z.string(),
  name: z.string(),
  locked: z.boolean().optional(),
  breed: z.string().nullish(),
  /** ISO timestamp at UTC midnight of the birth date. */
  birthDate: z.string().nullish(),
  avatarVersion: z.string().nullish(),
  archivedAt: z.string().nullish(),
});
export type Dog = z.infer<typeof dogSchema>;

const dogListSchema = z.array(dogSchema);

export const dogsQueryOptions = (userId: string | undefined) =>
  queryOptions({
    queryKey: ["dogs", userId],
    queryFn: async ({ signal }) =>
      dogListSchema.parse(await api.get("dogs", { signal }).json()),
    enabled: Boolean(userId),
  });

/**
 * Its own key, so ordinary dog edits don't refetch it; only archiving,
 * restoring and deleting invalidate it. The sidebar link reads it on every
 * page, so a short staleTime spares a request per navigation.
 */
export const archivedDogsQueryOptions = (userId: string | undefined) =>
  queryOptions({
    queryKey: ["archivedDogs", userId],
    queryFn: async ({ signal }) =>
      dogListSchema.parse(await api.get("dogs/archived", { signal }).json()),
    enabled: Boolean(userId),
    staleTime: 60_000,
  });
