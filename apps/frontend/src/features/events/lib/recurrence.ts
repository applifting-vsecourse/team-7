import { addDays, format, parseISO } from "date-fns";

import type { RepeatRule } from "@/features/events/schemas/scheduleSchema";

export function sameRepeatRule(
  a: RepeatRule | null | undefined,
  b: RepeatRule | null | undefined,
) {
  if (!a || !b) return !a && !b;
  return (
    a.endType === b.endType &&
    (a.endType === "date" ? a.until === b.until : a.weeks === b.weeks) &&
    [...a.days].sort((a, b) => a - b).join() ===
      [...b.days].sort((a, b) => a - b).join()
  );
}

/** Calendar dates, independent of DST and bounded even while an invalid form is edited. */
export function recurrenceDates(
  item: {
    date: string;
    repeat?: RepeatRule | null;
  },
  preservedUntil?: string,
): string[] {
  const start = parseISO(item.date);
  if (Number.isNaN(start.getTime())) return [];
  if (!item.repeat) return [item.date];
  const { repeat } = item;
  if (
    !repeat.days.length ||
    !Number.isInteger(repeat.weeks) ||
    repeat.weeks < 1
  ) {
    return [];
  }
  const end =
    preservedUntil ??
    (repeat.endType === "date"
      ? repeat.until
      : format(
          addDays(start, Math.min(1827, repeat.weeks * 7) - 1),
          "yyyy-MM-dd",
        ));
  if (!end || end < item.date) return [];
  const dates: string[] = [];
  for (let offset = 0; offset <= 1827; offset++) {
    const date = addDays(start, offset);
    const value = format(date, "yyyy-MM-dd");
    if (value > end) break;
    if (offset === 0 || repeat.days.includes(date.getDay() || 7)) {
      dates.push(value);
    }
  }
  return dates;
}
