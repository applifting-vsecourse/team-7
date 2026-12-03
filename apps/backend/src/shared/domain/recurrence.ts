import { BadRequestException } from "@nestjs/common";
import { localDayOf, shiftDay } from "./local-calendar";

export type RepeatInput = {
  days: number[];
  endType: "weeks" | "date";
  weeks: number;
  until?: string;
};

/** Resolve local wall time using zone offsets, preserving wall time across DST.
 * Gaps move forward by the DST gap; overlaps choose the earlier instant. */
export function atLocalTime(day: string, time: string, timeZone: string) {
  const target = Date.parse(`${day}T${time}Z`);
  const format = new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const wall = (instant: number) =>
    Date.parse(`${format.format(new Date(instant)).replace(" ", "T")}Z`);
  const offsets = [-86400000, 0, 86400000].map(
    (delta) => wall(target + delta) - target - delta,
  );
  const candidates = [...new Set(offsets)]
    .map((offset) => target - offset)
    .sort((a, b) => a - b);
  return new Date(
    candidates.find((instant) => wall(instant) === target) ??
      candidates.find((instant) => wall(instant) > target)!,
  );
}

export function localTimeOf(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

export function recurrenceDates(
  startsAt: Date,
  repeat: RepeatInput,
  timeZone: string,
  preservedUntil?: string,
) {
  if (
    !repeat.days.length ||
    new Set(repeat.days).size !== repeat.days.length ||
    repeat.days.some((day) => !Number.isInteger(day) || day < 1 || day > 7)
  )
    throw new BadRequestException("Choose at least one weekday");
  if (
    !Number.isInteger(repeat.weeks) ||
    repeat.weeks < 1 ||
    repeat.weeks > 261 ||
    !["weeks", "date"].includes(repeat.endType)
  )
    throw new BadRequestException("Choose a recurrence within five years");
  const firstDay = localDayOf(timeZone)(startsAt);
  const until =
    preservedUntil ??
    (repeat.endType === "weeks"
      ? shiftDay(firstDay, repeat.weeks * 7 - 1)
      : repeat.until);
  const limit = new Date(firstDay);
  limit.setUTCFullYear(limit.getUTCFullYear() + 5);
  if (
    !until ||
    !/^\d{4}-\d{2}-\d{2}$/.test(until) ||
    !Number.isFinite(Date.parse(until)) ||
    new Date(until).toISOString().slice(0, 10) !== until ||
    (preservedUntil ? until < firstDay : until <= firstDay) ||
    until > limit.toISOString().slice(0, 10)
  )
    throw new BadRequestException(
      "The recurrence end must follow the first occurrence and be within five years",
    );
  const time = localTimeOf(startsAt, timeZone);
  const dates = [startsAt];
  for (let day = shiftDay(firstDay, 1); day <= until; day = shiftDay(day, 1)) {
    if (repeat.days.includes(new Date(day).getUTCDay() || 7))
      dates.push(atLocalTime(day, time, timeZone));
  }
  return { dates, until, time };
}
