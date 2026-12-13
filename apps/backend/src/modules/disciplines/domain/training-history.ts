import { ConflictException } from "@nestjs/common";
import { Prisma } from "@/generated/prisma/client";
import { visibleVideo } from "@/shared/domain/event-videos";

// Training history (#155) that deleting a library item never takes along:
// a recorded result, one still waiting for undo (session deleted or result
// cleared), or a video the handler sees. Untrained plans may go.
export const trainingHistory = {
  OR: [
    { deletedAt: null, completedAt: { not: null } },
    {
      undoToken: { not: null },
      undoState: { path: ["completedAt"], not: Prisma.JsonNull },
    },
    { deletedAt: null, videos: { some: visibleVideo } },
  ],
} satisfies Prisma.ScheduledExerciseWhereInput;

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
