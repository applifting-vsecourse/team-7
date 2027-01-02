import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { cancellationReasons } from "@/entities/subscription/cancellation";
import { api } from "@/lib/api-client";

export const analyticsEventTypes = [
  "dog_created",
  "plan_created",
  "exercise_scheduled",
  "result_saved",
  "trial_started",
  "subscription_paid",
  "subscription_cancelled",
  "subscription_resumed",
  "user_registered",
  "clicker_used",
  "video_uploaded",
  "lesson_scheduled",
  "lesson_completed",
  "goal_completed",
  "catalog_discipline_added",
  "onboarding_completed",
] as const;
export type AnalyticsEventType = (typeof analyticsEventTypes)[number];

export const analyticsFeatures = [
  "planning",
  "results",
  "clicker",
  "video",
  "trainerLesson",
  "goalCompleted",
  "catalog",
  "onboarding",
  "trial",
] as const;
export type AnalyticsFeature = (typeof analyticsFeatures)[number];

const ratio = z.number().min(0).max(1).nullable();

export const analyticsSchema = z.object({
  from: z.string(),
  to: z.string(),
  revenue: z.object({
    months: z.array(
      z.object({
        month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
        amountCzk: z.int().nonnegative(),
      }),
    ),
    yearly: z.int().nonnegative(),
    monthly: z.int().nonnegative(),
    monthlyShare: ratio,
    yearlyShare: ratio,
    reasons: z.array(
      z.object({
        reason: z.enum(cancellationReasons).nullable(),
        count: z.int().nonnegative(),
      }),
    ),
    shared: z.object({
      opened: z.int().nonnegative(),
      clicked: z.int().nonnegative(),
      registered: z.int().nonnegative(),
    }),
  }),
  activeUsers: z.number(),
  weeks: z.array(
    z.object({
      weekStart: z.string(),
      activeUsers: z.number(),
      retainedNextWeek: z.number().nullable(),
      retention: ratio,
    }),
  ),
  retention: ratio,
  trials: z.number(),
  convertedTrials: z.number(),
  trialConversion: ratio,
  cancellations: z.number(),
  actingUsers: z.number(),
  features: z.array(
    z.object({
      feature: z.enum(analyticsFeatures),
      users: z.number(),
      share: ratio,
    }),
  ),
  funnel: z.object({
    registered: z.number(),
    addedDog: z.number(),
    scheduledExercise: z.number(),
    savedResult: z.number(),
  }),
});
export type AnalyticsData = z.infer<typeof analyticsSchema>;

export const analyticsEventsSchema = z.object({
  total: z.number(),
  counts: z.partialRecord(z.enum(analyticsEventTypes), z.number()),
  events: z.array(
    z.object({ type: z.enum(analyticsEventTypes), occurredAt: z.string() }),
  ),
});
export type AnalyticsEventsData = z.infer<typeof analyticsEventsSchema>;

export type AnalyticsPeriod = { from: string; to: string };

const search = ({ from, to }: AnalyticsPeriod) => ({
  from,
  to,
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
});

const analyticsKey = (period: AnalyticsPeriod) =>
  ["admin", "analytics", period.from, period.to] as const;

export const adminAnalyticsQueryOptions = (period: AnalyticsPeriod) =>
  queryOptions({
    queryKey: analyticsKey(period),
    queryFn: async ({ signal }) =>
      analyticsSchema.parse(
        await api
          .get("admin/reports/usage", { signal, searchParams: search(period) })
          .json(),
      ),
    placeholderData: keepPreviousData,
  });

export const adminAnalyticsEventsQueryOptions = (period: AnalyticsPeriod) =>
  queryOptions({
    queryKey: [...analyticsKey(period), "events"],
    queryFn: async ({ signal }) =>
      analyticsEventsSchema.parse(
        await api
          .get("admin/reports/usage-log", {
            signal,
            searchParams: search(period),
          })
          .json(),
      ),
    placeholderData: keepPreviousData,
  });
