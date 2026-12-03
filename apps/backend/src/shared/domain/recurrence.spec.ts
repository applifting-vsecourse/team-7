import { describe, expect, it } from "vitest";
import { atLocalTime, recurrenceDates } from "./recurrence";

const repeat = { days: [1, 3], endType: "weeks" as const, weeks: 2 };
describe("weekly recurrence", () => {
  it("uses five calendar years even when the interval includes two leap days", () => {
    const result = recurrenceDates(
      new Date("2027-03-01T09:00:00Z"),
      {
        ...repeat,
        endType: "date",
        until: "2032-03-01",
      },
      "Europe/Prague",
    );
    expect(result.until).toBe("2032-03-01");
    expect(() =>
      recurrenceDates(
        new Date("2027-03-01T09:00:00Z"),
        {
          ...repeat,
          endType: "date",
          until: "2032-03-02",
        },
        "Europe/Prague",
      ),
    ).toThrow();
  });
  it("keeps the first occurrence and uses an inclusive whole-week window", () => {
    const result = recurrenceDates(
      new Date("2026-10-27T09:00:00Z"),
      repeat,
      "Europe/Prague",
    );
    expect(result.until).toBe("2026-11-09");
    expect(result.dates.map((date) => date.toISOString().slice(0, 10))).toEqual(
      ["2026-10-27", "2026-10-28", "2026-11-02", "2026-11-04", "2026-11-09"],
    );
  });
  it("keeps the handler's local time across daylight saving", () => {
    const result = recurrenceDates(
      new Date("2026-03-22T09:00:00Z"),
      {
        days: [7],
        endType: "weeks",
        weeks: 3,
      },
      "Europe/Prague",
    );
    expect(result.dates.map((date) => date.toISOString())).toEqual([
      "2026-03-22T09:00:00.000Z",
      "2026-03-29T08:00:00.000Z",
      "2026-04-05T08:00:00.000Z",
    ]);
  });
  it("moves nonexistent wall times forward and chooses earlier ambiguous times", () => {
    expect(
      atLocalTime("2026-03-29", "02:30:00", "Europe/Prague").toISOString(),
    ).toBe("2026-03-29T01:30:00.000Z");
    expect(
      atLocalTime("2026-10-25", "02:30:00", "Europe/Prague").toISOString(),
    ).toBe("2026-10-25T00:30:00.000Z");
  });
  it.each([
    { ...repeat, days: [] },
    { ...repeat, days: [1, 1] },
    { ...repeat, days: [8] },
    { ...repeat, weeks: 0 },
    { ...repeat, weeks: 262 },
    { ...repeat, endType: "date" as const, until: "2026-10-27" },
    { ...repeat, endType: "date" as const, until: "2027-02-30" },
  ])("rejects invalid rules %j", (rule) => {
    expect(() =>
      recurrenceDates(new Date("2026-10-27T09:00:00Z"), rule, "Europe/Prague"),
    ).toThrow();
  });
});
