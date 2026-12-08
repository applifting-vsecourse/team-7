import type { AnalyticsEventRow, AnalyticsPeriod } from "./product-analytics";
import type { AnalyticsEventType } from "@/generated/prisma/client";

/** Features whose real use the product owner wants to see, with the events that show it. */
export const features = {
  planning: ["exercise_scheduled"],
  results: ["result_saved"],
  clicker: ["clicker_used"],
  video: ["video_uploaded"],
  trainerLesson: ["lesson_scheduled", "lesson_completed"],
  goalCompleted: ["goal_completed"],
  catalog: ["catalog_discipline_added"],
  onboarding: ["onboarding_completed"],
  trial: ["trial_started"],
} as const satisfies Record<string, readonly AnalyticsEventType[]>;
export type Feature = keyof typeof features;

/** How far a new user got: the events behind each funnel step. */
export const funnelSteps = {
  addedDog: "dog_created",
  scheduledExercise: "exercise_scheduled",
  savedResult: "result_saved",
} as const satisfies Record<string, AnalyticsEventType>;

export type FeatureUsage = {
  /** Users with any recorded action in the period: the base for each share. */
  actingUsers: number;
  features: { feature: Feature; users: number; share: number | null }[];
  /** Of the users who registered in the period, how far each one got so far. */
  funnel: {
    registered: number;
    addedDog: number;
    scheduledExercise: number;
    savedResult: number;
  };
};

/**
 * Which features users really use in a period, and where new users drop off.
 * Expects every event in the period, plus the funnel steps that users who
 * registered in it reached later, so those count too.
 */
export function featureUsage(
  events: AnalyticsEventRow[],
  { from, to, dayOf }: Pick<AnalyticsPeriod, "from" | "to" | "dayOf">,
): FeatureUsage {
  const inPeriod = events.filter((event) => {
    const day = dayOf(event.occurredAt);
    return day >= from && day <= to;
  });
  const actors = (types: readonly AnalyticsEventType[]) =>
    new Set(
      inPeriod
        .filter((event) => types.includes(event.type))
        .map((event) => event.actorHash),
    );
  const acting = new Set(inPeriod.map((event) => event.actorHash)).size;

  const registered = actors(["user_registered"]);
  const reached = (type: AnalyticsEventType) =>
    new Set(
      events
        .filter(
          (event) => event.type === type && registered.has(event.actorHash),
        )
        .map((event) => event.actorHash),
    ).size;

  return {
    actingUsers: acting,
    features: (Object.keys(features) as Feature[])
      .map((feature) => {
        const users = actors(features[feature]).size;
        return { feature, users, share: acting ? users / acting : null };
      })
      .sort((a, b) => b.users - a.users),
    funnel: {
      registered: registered.size,
      addedDog: reached(funnelSteps.addedDog),
      scheduledExercise: reached(funnelSteps.scheduledExercise),
      savedResult: reached(funnelSteps.savedResult),
    },
  };
}
