import { format } from "date-fns";
import { keyFromSelector } from "i18next";
import { z } from "zod";

import { messageSelectors } from "@/i18n/messages";

export const repeatRuleSchema = z.object({
  days: z
    .array(z.number().int().min(1).max(7))
    .min(1, keyFromSelector(messageSelectors.repeatDays)),
  endType: z.enum(["weeks", "date"]),
  weeks: z
    .number({ error: keyFromSelector(messageSelectors.repeatWeeks) })
    .int(keyFromSelector(messageSelectors.repeatWeeks))
    .min(1, keyFromSelector(messageSelectors.repeatWeeks)),
  until: z.iso
    .date({ error: keyFromSelector(messageSelectors.repeatEnd) })
    .optional(),
});
export type RepeatRule = z.infer<typeof repeatRuleSchema>;

const invalid = keyFromSelector(messageSelectors.scheduleInvalid);
export const scheduleSchema = z.object({
  exercises: z
    .array(
      z
        .object({
          exerciseId: z.string().min(1, invalid),
          date: z.iso.date({ error: invalid }),
          time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, invalid),
          durationMinutes: z.number().int().min(1, invalid).max(1440, invalid),
          repeat: repeatRuleSchema.nullish(),
        })
        .superRefine((item, context) => {
          if (!item.repeat) return;
          const { repeat } = item;
          if (
            repeat.endType === "date" &&
            (!repeat.until || repeat.until <= item.date)
          ) {
            context.addIssue({
              code: "custom",
              path: ["repeat", "until"],
              message: keyFromSelector(messageSelectors.repeatEnd),
            });
          }
          const start = new Date(`${item.date}T12:00:00`);
          const limit = new Date(start);
          limit.setFullYear(limit.getFullYear() + 5);
          if (
            (repeat.endType === "weeks" && repeat.weeks * 7 > 1827) ||
            (repeat.endType === "date" &&
              repeat.until &&
              new Date(`${repeat.until}T12:00:00`) > limit)
          ) {
            context.addIssue({
              code: "custom",
              path: ["repeat", repeat.endType === "date" ? "until" : "weeks"],
              message: keyFromSelector(messageSelectors.repeatRange),
            });
          }
        })
        .refine(
          (value) => {
            const date = new Date(`${value.date}T${value.time}`);
            return (
              !Number.isNaN(date.getTime()) &&
              date.getHours() === Number(value.time.slice(0, 2)) &&
              date.getMinutes() === Number(value.time.slice(3))
            );
          },
          { message: invalid, path: ["time"] },
        ),
    )
    .min(1, invalid)
    .max(100, invalid),
});
export type ScheduleValues = z.infer<typeof scheduleSchema>;

export const futureScheduleSchema = scheduleSchema.superRefine(
  (values, context) => {
    values.exercises.forEach((item, index) => {
      if (item.date < format(new Date(), "yyyy-MM-dd")) {
        context.addIssue({
          code: "custom",
          path: ["exercises", index, "date"],
          message: keyFromSelector(messageSelectors.trainingFutureDate),
        });
      }
    });
  },
);
