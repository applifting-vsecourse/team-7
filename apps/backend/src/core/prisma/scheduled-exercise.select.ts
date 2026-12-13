import type { Prisma } from "@/generated/prisma/client";

/** A recorded session's own fields, without undo and soft-delete internals. */
export const sessionResultSelect = {
  id: true,
  createdAt: true,
  dogId: true,
  exerciseId: true,
  completedAt: true,
  seriesId: true,
  kind: true,
  startsAt: true,
  durationMinutes: true,
  rating: true,
  successfulAttempts: true,
  totalAttempts: true,
  elapsedSeconds: true,
  note: true,
} satisfies Prisma.ScheduledExerciseSelect;

/** A session as the calendar and exercise history show it. */
export const calendarEventSelect = {
  ...sessionResultSelect,
  dog: { select: { id: true, name: true, avatarVersion: true } },
  exercise: {
    select: {
      id: true,
      name: true,
      procedure: true,
      steps: true,
      goal: {
        select: {
          id: true,
          name: true,
          discipline: { select: { id: true, name: true } },
        },
      },
    },
  },
} satisfies Prisma.ScheduledExerciseSelect;
