import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api-client";

import {
  eventSchema,
  eventsKey,
} from "@/features/events/api/eventsQueryOptions";

const weeklyStatsSchema = z.object({
  weekStart: z.string(),
  weekEnd: z.string(),
  completedExercises: z.number(),
  plannedExercises: z.number(),
  streakWeeks: z.number(),
  // Last week was empty; the next empty week breaks the streak (US-007).
  streakPaused: z.boolean().default(false),
  dogProgress: z
    .array(
      z.object({
        dog: z.object({ id: z.string(), name: z.string() }),
        completed: z.number(),
        planned: z.number(),
      }),
    )
    .default([]),
  trainingMinutes: z.number(),
  satisfaction: z.number().nullable(),
  // Older APIs do not yet expose measured attempts. Missing data is not 0%.
  successRate: z.number().min(0).max(1).nullable().default(null),
  successHistory: z
    .array(
      z.object({
        weekStart: z.string(),
        successRate: z.number().min(0).max(1).nullable(),
      }),
    )
    .default([]),
  planHistory: z
    .array(
      z.object({
        weekStart: z.string(),
        rate: z.number().min(0).max(1).nullable(),
      }),
    )
    .default([]),
  trendsLocked: z.boolean().default(false),
  satisfactionHistory: z.array(
    z.object({ weekStart: z.string(), rating: z.number() }),
  ),
});
export type WeeklyStatsData = z.infer<typeof weeklyStatsSchema>;

const weeklyRecapSchema = z.object({
  weekStart: z.string(),
  weekEnd: z.string(),
  completed: z.number(),
  // US-019: completions per day, Monday first.
  perDay: z.array(z.number()).length(7).default([0, 0, 0, 0, 0, 0, 0]),
  minutes: z.number(),
  dogs: z.array(z.object({ id: z.string(), name: z.string() })),
  biggestGain: z
    .object({
      dog: z.object({ id: z.string(), name: z.string() }),
      exercise: z.object({ id: z.string(), name: z.string() }),
      delta: z.number(),
    })
    .nullable(),
  nextWeek: z.object({
    weekStart: z.string(),
    planned: z.array(z.number()).length(7),
  }),
});
export type WeeklyRecapData = z.infer<typeof weeklyRecapSchema>;

const welcomeBackSchema = z.object({
  dog: z.object({ id: z.string(), name: z.string() }),
  exercise: z.object({ id: z.string(), name: z.string() }),
  easier: z.boolean(),
  lastResult: z
    .object({ successful: z.number(), total: z.number() })
    .nullable(),
});
export type WelcomeBackData = z.infer<typeof welcomeBackSchema>;

export const overviewSchema = z.object({
  today: z.string(),
  tomorrow: z.string(),
  // US-011: Sunday to Tuesday only, otherwise null.
  // US-013: after a pause of two weeks or more, otherwise null.
  welcomeBack: welcomeBackSchema.nullable().default(null),
  weeklyRecap: weeklyRecapSchema.nullable().default(null),
  stats: weeklyStatsSchema,
  events: z.array(eventSchema),
  // In-progress disciplines with nothing planned this week (#19), never trained first.
  neglected: z.array(
    z.object({
      dog: eventSchema.shape.dog,
      discipline: z.object({ id: z.string(), name: z.string() }),
      lastTrainedAt: z.string().nullable(),
    }),
  ),
});
export type NeglectedDiscipline = z.infer<
  typeof overviewSchema
>["neglected"][number];

export function nextOverviewRefresh() {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return midnight.getTime() - now.getTime() + 1000;
}

export const overviewQueryOptions = (
  userId: string | undefined,
  dogIds: string[] | null,
) => {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const selection = dogIds === null ? null : [...dogIds].sort().join(",");
  return queryOptions({
    queryKey: [...eventsKey(userId), "overview", timeZone, selection],
    enabled: Boolean(userId),
    queryFn: async ({ signal }) =>
      overviewSchema.parse(
        await api
          .get("overview", {
            signal,
            searchParams: {
              timeZone,
              ...(selection !== null && { dogIds: selection }),
            },
          })
          .json(),
      ),
    // Keep the day groups and current week correct when the page stays open overnight.
    refetchInterval: nextOverviewRefresh,
    // Changing the dog filter keeps the current overview on screen while the
    // new one loads, so tiles, counters and bars animate to the new data
    // instead of the page dropping back to its loading state.
    placeholderData: keepPreviousData,
    // Offline, TanStack would pause the request and keep showing the old data;
    // fail instead so the overview shows its error and retry (#19 AC).
    networkMode: "always",
  });
};

export const monthlyRecapSchema = z.object({
  month: z.string(),
  perDay: z.array(z.number()),
  completed: z.number(),
  activeDays: z.number(),
  previousCompleted: z.number(),
  bestDay: z.string().nullable(),
  topExercise: z
    .object({ id: z.string(), name: z.string(), count: z.number() })
    .nullable(),
  successRate: z.number().min(0).max(1).nullable(),
});
export type MonthlyRecapData = z.infer<typeof monthlyRecapSchema>;

/** US-017: one month (`YYYY-MM`) of the selected dogs, for the month card. */
export const monthlyRecapQueryOptions = (
  userId: string | undefined,
  dogIds: string[] | null,
  month: string,
) => {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const selection = dogIds === null ? null : [...dogIds].sort().join(",");
  return queryOptions({
    queryKey: [
      ...eventsKey(userId),
      "overview-month",
      timeZone,
      selection,
      month,
    ],
    enabled: Boolean(userId),
    queryFn: async ({ signal }) =>
      monthlyRecapSchema.parse(
        await api
          .get("overview/month", {
            signal,
            searchParams: {
              timeZone,
              month,
              ...(selection !== null && { dogIds: selection }),
            },
          })
          .json(),
      ),
    // Paging months or changing dogs eases the old month into the new one.
    placeholderData: keepPreviousData,
  });
};
