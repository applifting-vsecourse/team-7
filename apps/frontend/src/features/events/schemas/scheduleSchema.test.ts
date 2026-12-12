import { afterEach, describe, expect, it, vi } from "vitest";

import { recurrenceDates } from "@/features/events/lib/recurrence";

import { futureScheduleSchema, scheduleSchema } from "./scheduleSchema";
const exercise = {
  exerciseId: "e1",
  date: "2026-10-25",
  time: "07:15",
  durationMinutes: 10,
};
afterEach(() => vi.useRealTimers());
describe("schedule form validation", () => {
  it("rejects past dates at each exercise's date field and rechecks the current day", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 25, 9));
    const input = {
      exercises: [exercise, { ...exercise, date: "2026-10-26" }],
    };
    expect(futureScheduleSchema.safeParse(input).success).toBe(true);
    vi.setSystemTime(new Date(2026, 9, 26, 9));
    const result = futureScheduleSchema.safeParse(input);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.path)).toEqual([
        ["exercises", 0, "date"],
      ]);
    }
  });
  it("accepts independently timed exercises", () => {
    expect(
      scheduleSchema.safeParse({
        exercises: [
          exercise,
          {
            ...exercise,
            exerciseId: "e2",
            date: "2026-10-26",
            time: "18:30",
            durationMinutes: 45,
          },
        ],
      }).success,
    ).toBe(true);
  });
  it.each([
    { date: "2026-02-30" },
    { time: "24:00" },
    { time: "" },
    { durationMinutes: 0 },
    { durationMinutes: 1441 },
    { durationMinutes: 1.5 },
  ])("rejects invalid scheduling fields %j", (invalid) => {
    expect(
      scheduleSchema.safeParse({ exercises: [{ ...exercise, ...invalid }] })
        .success,
    ).toBe(false);
  });
  it("requires at least one exercise", () => {
    expect(scheduleSchema.safeParse({ exercises: [] }).success).toBe(false);
  });
});

describe("repeat scheduling", () => {
  const repeat = { days: [1, 3], endType: "weeks" as const, weeks: 4 };
  it("includes the original occurrence and only selected weekdays in a four week window", () => {
    const dates = recurrenceDates({ date: "2026-10-14", repeat });
    expect(dates).toHaveLength(8);
    expect(dates[0]).toBe("2026-10-14");
    expect(dates.at(-1)).toBe("2026-11-09");
    expect(recurrenceDates({ date: "2026-10-15", repeat })[0]).toBe(
      "2026-10-15",
    );
  });
  it("honours an inclusive calendar end across a year boundary", () => {
    expect(
      recurrenceDates({
        date: "2026-12-30",
        repeat: { ...repeat, endType: "date", until: "2027-01-04" },
      }),
    ).toEqual(["2026-12-30", "2027-01-04"]);
  });
  it("previews an edited rule within the original series boundary", () => {
    expect(
      recurrenceDates(
        { date: "2026-11-23", repeat: { ...repeat, days: [1, 3, 5] } },
        "2026-11-29",
      ),
    ).toEqual(["2026-11-23", "2026-11-25", "2026-11-27"]);
  });
  it("includes the last day at the five calendar year limit", () => {
    const item = {
      ...exercise,
      date: "2027-03-01",
      repeat: {
        ...repeat,
        days: [1],
        endType: "date" as const,
        until: "2032-03-01",
      },
    };
    expect(scheduleSchema.safeParse({ exercises: [item] }).success).toBe(true);
    expect(recurrenceDates(item).at(-1)).toBe("2032-03-01");
  });
  it.each([
    { ...repeat, days: [] },
    { ...repeat, weeks: 0 },
    { ...repeat, weeks: 1.5 },
    { ...repeat, weeks: 300 },
    { ...repeat, endType: "date", until: "2026-10-25" },
    { ...repeat, endType: "date", until: "2035-10-25" },
  ])("rejects an invalid repeat rule %j", (rule) => {
    expect(
      scheduleSchema.safeParse({ exercises: [{ ...exercise, repeat: rule }] })
        .success,
    ).toBe(false);
  });
  it("keeps recurrence previews bounded for an invalid range", () => {
    expect(
      recurrenceDates({
        date: "2026-10-14",
        repeat: { ...repeat, days: [1, 2, 3, 4, 5, 6, 7], weeks: 1e9 },
      }),
    ).toHaveLength(1827);
  });
});
