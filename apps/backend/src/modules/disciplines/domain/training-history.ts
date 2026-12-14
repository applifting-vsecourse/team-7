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

// A dog's recorded goal completion is history of the goal too.
export const completedGoal = {
  completedAt: { not: null },
} satisfies Prisma.DogGoalWhereInput;

// So is an exercise a dog mastered.
export const masteredExercise = {
  status: "mastered",
} satisfies Prisma.DogExerciseWhereInput;

/** A session deleted or with its result cleared, still holding the undo. */
export type UndoRow = {
  id: string;
  undoState: unknown;
  deletedAt: Date | null;
  hasVideo: boolean;
};

/**
 * Decides a library delete. `recorded` is any history found in the database
 * (a result, a visible video, a completed goal, a mastered exercise). A row
 * waiting for undo is history while the undo can still bring back its result
 * or videos; otherwise it goes with the item.
 */
export function libraryDelete(
  recorded: boolean,
  undoRows: UndoRow[],
  now = new Date(),
): { hasHistory: boolean; deletableUndoIds: string[] } {
  const kept = undoRows.some(
    (row) =>
      ((row.undoState as { completedAt?: unknown } | null)?.completedAt !=
        null ||
        row.hasVideo) &&
      !undoExpired(row.undoState, row.deletedAt, now),
  );
  const hasHistory = recorded || kept;
  return {
    hasHistory,
    deletableUndoIds: hasHistory ? [] : undoRows.map(({ id }) => id),
  };
}

export const hasHistory = () =>
  new ConflictException({
    code: "hasHistory",
    message: "The item has training history and cannot be deleted",
  });

// scheduled_exercise.exerciseId restricts deletes: the database backstop.
export const isForeignKeyViolation = (error: unknown) =>
  (error as { code?: unknown } | null)?.code === "P2003";

// The delete transaction ran out of time waiting for a lock.
export const isTransactionTimeout = (error: unknown) =>
  (error as { code?: unknown } | null)?.code === "P2028";
