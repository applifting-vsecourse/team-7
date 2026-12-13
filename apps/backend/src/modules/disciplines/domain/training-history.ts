import { ConflictException } from "@nestjs/common";
import type { Prisma } from "@/generated/prisma/client";

// A recorded result or a kept video is training history (#155). Deleting a
// library item never takes it along; plans not yet trained may go.
export const trainingHistory = {
  deletedAt: null,
  OR: [
    { completedAt: { not: null } },
    { videos: { some: { status: { not: "deleting" } } } },
  ],
} satisfies Prisma.ScheduledExerciseWhereInput;

export const hasHistory = () =>
  new ConflictException({
    code: "hasHistory",
    message: "The item has training history and cannot be deleted",
  });

// scheduled_exercise.exerciseId restricts deletes: the database backstop.
export const isForeignKeyViolation = (error: unknown) =>
  (error as { code?: unknown } | null)?.code === "P2003";
