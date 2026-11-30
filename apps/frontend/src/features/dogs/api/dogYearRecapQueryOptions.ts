import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api-client";

import { dogProfileKey } from "./dogProfileQueryOptions";

const named = z.object({ id: z.string(), name: z.string() });
const yearRecapSchema = z.object({
  year: z.number(),
  trainings: z.number(),
  minutes: z.number(),
  perMonth: z.array(z.number()).length(12),
  topExercises: z.array(named.extend({ count: z.number() })),
  biggestLeap: z
    .object({ exercise: named, from: z.number(), to: z.number() })
    .nullable(),
  longestStreakWeeks: z.number(),
  handlerType: z.object({
    kind: z.enum(["early", "evening", "weekend", "steady"]),
    share: z.number(),
  }),
  goals: z.array(named.extend({ completedAt: z.string() })),
});
export type YearRecap = z.infer<typeof yearRecapSchema>;

/** US-016: null outside December and January or with too few trainings. */
export const dogYearRecapQueryOptions = (
  userId: string | undefined,
  dogId: string,
) =>
  queryOptions({
    queryKey: [...dogProfileKey(userId), dogId, "year-recap"],
    enabled: Boolean(userId),
    queryFn: async ({ signal }) =>
      z.object({ recap: yearRecapSchema.nullable() }).parse(
        await api
          .get(`dogs/${encodeURIComponent(dogId)}/year-recap`, {
            searchParams: {
              timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            },
            signal,
          })
          .json(),
      ).recap,
  });
