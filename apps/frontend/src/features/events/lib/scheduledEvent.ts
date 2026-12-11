import { format, parseISO } from "date-fns";

import type { Measurement } from "@/features/clicker/atoms/clickerAtom";
import type { EventScope } from "@/features/events/api/eventMutations";
import type { ScheduledEvent } from "@/features/events/api/eventsQueryOptions";
import type { EventResultValues } from "@/features/events/schemas/eventResultSchema";
import type { ScheduleValues } from "@/features/events/schemas/scheduleSchema";

import { recurrenceDates, sameRepeatRule } from "./recurrence";

export function eventMeasurement(event: ScheduledEvent): Measurement | null {
  const { successfulAttempts, totalAttempts, elapsedSeconds } = event;
  return elapsedSeconds != null &&
    successfulAttempts != null &&
    totalAttempts != null
    ? { successfulAttempts, totalAttempts, elapsedSeconds }
    : null;
}

export function eventResultPayload(
  values: EventResultValues,
  measurement: Measurement | null,
  clearMeasurement: boolean,
) {
  return {
    ...values,
    ...(measurement ??
      (clearMeasurement
        ? {
            successfulAttempts: null,
            totalAttempts: null,
            elapsedSeconds: null,
          }
        : {})),
  };
}

export function measurementAttempts({
  successfulAttempts,
  totalAttempts,
}: Measurement) {
  return [
    ...Array<boolean>(successfulAttempts).fill(true),
    ...Array<boolean>(totalAttempts - successfulAttempts).fill(false),
  ];
}

export function eventScheduleDefaults(event: ScheduledEvent): ScheduleValues {
  return {
    exercises: [
      {
        // Only keys the form row; a lesson has no exercise and none is sent.
        exerciseId: event.exercise?.id ?? event.id,
        date: format(parseISO(event.startsAt), "yyyy-MM-dd"),
        time: format(parseISO(event.startsAt), "HH:mm"),
        durationMinutes: event.durationMinutes,
        repeat: event.series
          ? {
              days: event.series.days,
              endType: event.series.endType,
              weeks: event.series.weeks,
              until: event.series.until.slice(0, 10),
            }
          : null,
      },
    ],
  };
}

export function scheduleValuesForValidation(
  values: ScheduleValues,
  series: ScheduledEvent["series"],
) {
  // A single exception may move beyond its unchanged series' end date.
  return {
    ...values,
    exercises: values.exercises.map((item) =>
      series && sameRepeatRule(item.repeat, series)
        ? { ...item, repeat: null }
        : item,
    ),
  };
}

export function eventScheduleDetails(
  row: ScheduleValues["exercises"][number],
  series: ScheduledEvent["series"],
) {
  const ruleChanged = Boolean(series) && !sameRepeatRule(row.repeat, series);
  const occurrences = recurrenceDates(
    row,
    row.repeat?.endType === "weeks" &&
      series?.endType === "weeks" &&
      row.repeat.weeks === series.weeks
      ? series.until
      : undefined,
  );
  return { ruleChanged, occurrences };
}

export function eventSchedulePayload(
  event: ScheduledEvent,
  row: ScheduleValues["exercises"][number],
  scope: EventScope,
  ruleChanged: boolean,
) {
  return {
    startsAt: new Date(`${row.date}T${row.time}`),
    durationMinutes: row.durationMinutes,
    ...(event.seriesId ? { scope } : {}),
    ...(ruleChanged || (!event.series && row.repeat)
      ? { repeat: row.repeat ?? null }
      : {}),
  };
}

export function scheduleTimingChanged(
  event: ScheduledEvent,
  row: ScheduleValues["exercises"][number],
) {
  return (
    new Date(`${row.date}T${row.time}`).toISOString() !==
      new Date(event.startsAt).toISOString() ||
    row.durationMinutes !== event.durationMinutes
  );
}
