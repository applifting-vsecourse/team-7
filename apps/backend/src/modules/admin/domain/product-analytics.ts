import type { AnalyticsEventType } from "@/generated/prisma/client";
import { shiftDay } from "@/shared/domain/local-calendar";

export type AnalyticsEventRow = {
  type: AnalyticsEventType;
  actorHash: string;
  occurredAt: Date;
};

export type AnalyticsPeriod = {
  /** First day of the period, `YYYY-MM-DD` in the viewer's time zone. */
  from: string;
  /** Last day of the period, inclusive. */
  to: string;
  /** The viewer's today, to know which weeks have finished. */
  today: string;
  dayOf: (date: Date) => string;
};

export type WeeklyActivity = {
  /** Monday of the week. */
  weekStart: string;
  activeUsers: number;
  /** Of this week's active users, how many were active the following week; null until that week ends. */
  retainedNextWeek: number | null;
  /** retainedNextWeek / activeUsers; null when it cannot be computed. */
  retention: number | null;
};

export type ProductAnalytics = {
  /** Users who saved at least one training result in the period. */
  activeUsers: number;
  weeks: WeeklyActivity[];
  /** Retention over every week of the period whose following week has ended. */
  retention: number | null;
  trials: number;
  /** Trials started in the period that were later paid for. */
  convertedTrials: number;
  trialConversion: number | null;
  cancellations: number;
};

/** Monday of the week containing `day`. */
export const weekStartOf = (day: string) =>
  shiftDay(day, -((new Date(day).getUTCDay() + 6) % 7));

const ratio = (part: number, whole: number) => (whole ? part / whole : null);

/**
 * Computes the F-69 metrics from analytics events. A user is active when they
 * saved a training result; weekly retention is the share of a week's active
 * users who are active again the following week. Expects every event from
 * the period's first Monday to the end of the week after the period, which
 * retention reads, plus the trial actors' later payments: a trial converts
 * whenever it is paid.
 */
export function productAnalytics(
  events: AnalyticsEventRow[],
  period: AnalyticsPeriod,
): ProductAnalytics {
  const { from, to, today, dayOf } = period;
  const inPeriod = (day: string) => day >= from && day <= to;
  const days = events.map((event) => ({
    ...event,
    day: dayOf(event.occurredAt),
  }));
  const results = days.filter((event) => event.type === "result_saved");

  const activeByWeek = new Map<string, Set<string>>();
  for (const event of results) {
    const week = weekStartOf(event.day);
    const actors = activeByWeek.get(week) ?? new Set<string>();
    actors.add(event.actorHash);
    activeByWeek.set(week, actors);
  }

  const weeks: WeeklyActivity[] = [];
  for (let week = weekStartOf(from); week <= to; week = shiftDay(week, 7)) {
    const active = activeByWeek.get(week) ?? new Set<string>();
    const next = shiftDay(week, 7);
    const nextActive = activeByWeek.get(next) ?? new Set<string>();
    const retainedNextWeek =
      shiftDay(next, 6) < today
        ? [...active].filter((actor) => nextActive.has(actor)).length
        : null;
    weeks.push({
      weekStart: week,
      activeUsers: active.size,
      retainedNextWeek,
      retention:
        retainedNextWeek === null ? null : ratio(retainedNextWeek, active.size),
    });
  }
  const measured = weeks.filter((week) => week.retainedNextWeek !== null);

  const trials = days.filter(
    (event) => event.type === "trial_started" && inPeriod(event.day),
  );
  // A trial converted when the actor paid at or after it, so only each
  // actor's latest payment matters.
  const lastPayment = new Map<string, Date>();
  for (const event of events) {
    if (event.type !== "subscription_paid") continue;
    const previous = lastPayment.get(event.actorHash);
    if (!previous || event.occurredAt > previous)
      lastPayment.set(event.actorHash, event.occurredAt);
  }
  const convertedTrials = trials.filter((trial) => {
    const paid = lastPayment.get(trial.actorHash);
    return paid !== undefined && paid >= trial.occurredAt;
  }).length;

  return {
    activeUsers: new Set(
      results.filter((event) => inPeriod(event.day)).map((e) => e.actorHash),
    ).size,
    weeks,
    retention: ratio(
      measured.reduce((sum, week) => sum + week.retainedNextWeek!, 0),
      measured.reduce((sum, week) => sum + week.activeUsers, 0),
    ),
    trials: trials.length,
    convertedTrials,
    trialConversion: ratio(convertedTrials, trials.length),
    cancellations: days.filter(
      (event) => event.type === "subscription_cancelled" && inPeriod(event.day),
    ).length,
  };
}
