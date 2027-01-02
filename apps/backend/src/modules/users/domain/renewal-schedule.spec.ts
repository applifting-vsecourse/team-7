import { expect, it } from "vitest";
import { renewalNotice, renewalSchedule } from "./renewal-schedule";

it("keeps the reminder and deadline on Prague days five and seven across DST", () => {
  const start = new Date("2027-03-26T22:30Z");
  const { reminderAt, graceEndsAt } = renewalSchedule(start);
  expect(reminderAt.toISOString()).toBe("2027-03-31T21:30:00.000Z");
  expect(graceEndsAt.toISOString()).toBe("2027-04-02T21:30:00.000Z");
  expect(renewalNotice(start, reminderAt)).toMatchObject({
    kind: "reminder",
    deadline: "2027-04-02",
  });
  expect(renewalNotice(start, graceEndsAt)).toMatchObject({
    kind: "ended",
    next: null,
  });
});
