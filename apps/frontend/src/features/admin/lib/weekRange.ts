import { addDays, parseISO } from "date-fns";

/** "2. 11. – 8. 11." for the week starting on `weekStart` (a Monday). */
export function formatWeekRange(
  weekStart: string,
  locale: string,
  withYear = false,
) {
  const start = parseISO(weekStart);
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "numeric",
    ...(withYear && { year: "numeric" }),
  }).formatRange(start, addDays(start, 6));
}

/**
 * "22. 11." — the last day of the week after the one starting on `weekStart`.
 * A week's retention is known only once that following week has ended.
 */
export function formatNextWeekEnd(weekStart: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "numeric",
  }).format(addDays(parseISO(weekStart), 13));
}
