import { dayMs, localDayOf, shiftDay } from "@/shared/domain/local-calendar";

const day = localDayOf("Europe/Prague");

// Billing uses UTC instants. Keep the promised Prague date even when a
// daylight saving change would move a late-night payment across midnight.
export function renewalSchedule(start: Date) {
  function after(days: number) {
    const target = shiftDay(day(start), days);
    const date = new Date(start.getTime() + days * dayMs);
    const actual = day(date);
    if (actual !== target)
      date.setUTCHours(date.getUTCHours() + (actual < target ? 1 : -1));
    return date;
  }
  return { retryAt: after(3), reminderAt: after(5), graceEndsAt: after(7) };
}

export function renewalNotice(start: Date, now: Date) {
  const { retryAt, reminderAt, graceEndsAt } = renewalSchedule(start);
  const deadline = day(graceEndsAt);
  if (now >= graceEndsAt)
    return { kind: "ended", deadline, next: null } as const;
  if (now >= reminderAt) {
    if (day(now) !== day(reminderAt))
      return { kind: "skip", deadline, next: graceEndsAt } as const;
    return { kind: "reminder", deadline, next: graceEndsAt } as const;
  }
  return {
    kind: "failed",
    deadline,
    retry: now < retryAt ? day(retryAt) : null,
    next: reminderAt,
  } as const;
}
