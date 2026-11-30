import type { RepeatRule } from "../schemas/scheduleSchema";
import { addDays, format, parseISO } from "date-fns";

/** Calendar dates, independent of DST and bounded even while an invalid form is edited. */
export function recurrenceDates(item: {
  date: string;
  repeat?: RepeatRule | null;
}): string[] {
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
    repeat.endType === "date"
      ? repeat.until
      : format(
          addDays(start, Math.min(1827, repeat.weeks * 7) - 1),
          "yyyy-MM-dd",
        );
  if (!end || end < item.date) return [];
  const dates: string[] = [];
  for (let offset = 0; offset < 1827; offset++) {
    const date = addDays(start, offset);
    const value = format(date, "yyyy-MM-dd");
    if (value > end) break;
    if (offset === 0 || repeat.days.includes(date.getDay() || 7)) {
      dates.push(value);
    }
  }
  return dates;
}
