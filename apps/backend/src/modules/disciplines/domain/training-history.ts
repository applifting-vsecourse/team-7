import { ConflictException } from "@nestjs/common";
import type { Prisma } from "@/generated/prisma/client";
import { visibleVideo } from "@/shared/domain/event-videos";
import { undoExpired } from "@/shared/domain/undo-window";

// Training history (#155) that deleting a library item never takes along:
// a recorded result or a video the handler sees. Untrained plans may go.
export const trainingHistory = {
  OR: [
    { deletedAt: null, completedAt: { not: null } },
    { deletedAt: null, videos: { some: visibleVideo } },
  ],
} satisfies Prisma.ScheduledExerciseWhereInput;

/** A deleted session or cleared result is history while its undo can still
 * bring the result back. */
export const undoKeepsResult = (
  row: { undoState: unknown; deletedAt: Date | null },
  now = new Date(),
) =>
  (row.undoState as { completedAt?: unknown } | null)?.completedAt != null &&
  !undoExpired(row.undoState, row.deletedAt, now);

// A dog's recorded goal completion is history of the goal too.
export const completedGoal = {
  completedAt: { not: null },
} satisfies Prisma.DogGoalWhereInput;

export const hasHistory = () =>
  new ConflictException({
    code: "hasHistory",
    message: "The item has training history and cannot be deleted",
  });

// scheduled_exercise.exerciseId restricts deletes: the database backstop.
export const isForeignKeyViolation = (error: unknown) =>
  (error as { code?: unknown } | null)?.code === "P2003";
