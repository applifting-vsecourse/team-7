import {
  type CalendarDate,
  getDayOfWeek,
  getLocalTimeZone,
  today,
} from "@internationalized/date";

import type { AnalyticsPeriod } from "@/features/admin/api/adminAnalyticsQueryOptions";

/** Mirrors the API limit (MAX_PERIOD_DAYS in the backend). */
export const MAX_PERIOD_DAYS = 366;

export type DateRange = { start: CalendarDate; end: CalendarDate };

/** The last four weeks: from the Monday three weeks back to today. */
export function defaultRange(now = today(getLocalTimeZone())): DateRange {
  // "cs-CZ" weeks start on Monday, like the API's weekly retention.
  const monday = now.subtract({ days: getDayOfWeek(now, "cs-CZ") });
  return { start: monday.subtract({ weeks: 3 }), end: now };
}

export const toPeriod = ({ start, end }: DateRange): AnalyticsPeriod => ({
  from: start.toString(),
  to: end.toString(),
});

export const rangeTooLong = ({ start, end }: DateRange) =>
  end.compare(start) + 1 > MAX_PERIOD_DAYS;
