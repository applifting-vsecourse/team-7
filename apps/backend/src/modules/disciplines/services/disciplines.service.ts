import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  libraryDisciplineSelect,
  libraryGoalSelect,
  libraryExerciseSelect,
} from "@/core/prisma/library.select";
import { PrismaService } from "@/core/prisma/prisma.service";
import type { Prisma } from "@/generated/prisma/client";
import {
  disciplineDetailInclude,
  disciplineSummaryInclude,
  toDisciplineDetail,
  toDisciplineSummary,
  type DisciplineDetail,
  type DisciplineSummary,
} from "@/modules/disciplines/domain/discipline-details";
import {
  hasHistory,
  completedGoal,
  isForeignKeyViolation,
  isTransactionTimeout,
  trainingHistory,
  libraryDelete,
  masteredExercise,
} from "@/modules/disciplines/domain/training-history";
import { VIDEO_ADMISSION_LOCK } from "@/modules/videos/videos.constants";
import { visibleVideo } from "@/shared/domain/event-videos";
import { nextExercisePosition } from "@/shared/domain/exercise-order";
import { exerciseSteps } from "@/shared/domain/exercise-steps";
import type {
  DisciplineInput,
  GoalInput,
  ExerciseInput,
  LibraryDiscipline,
  LibraryGoal,
  LibraryExercise,
} from "@/shared/domain/library";
import {
  lockSubscription,
  subscriptionAccess,
} from "@/shared/subscription/subscription-access";
import { optionalText } from "@/shared/utils/optional-text";

// Uploads hold the video admission lock only briefly; wait for it a while.
const LIBRARY_DELETE_TRANSACTION = { maxWait: 5_000, timeout: 15_000 };
const changedMeanwhile = () =>
  new ConflictException("The item changed meanwhile; try again");

/** The exercises (and for a goal or discipline, the goals) a delete takes. */
type HistoryScope = {
  exercises: Prisma.ExerciseWhereInput;
  goals?: Prisma.GoalWhereInput;
  userId: string;
};

@Injectable()
export class DisciplinesService {
  constructor(private readonly prisma: PrismaService) {}

  async getDisciplines(userId: string): Promise<DisciplineSummary[]> {
    const access = await subscriptionAccess(this.prisma, userId);
    const rows = await this.prisma.discipline.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      include: access.isPlus
        ? disciplineSummaryInclude
        : {
            goals: {
              select: {
                ...disciplineSummaryInclude.goals.select,
                dogs: {
                  ...disciplineSummaryInclude.goals.select.dogs,
                  where: {
                    dog: { archivedAt: null, id: access.activeDogId ?? "" },
                  },
                },
              },
            },
          },
    });
    return rows.map(toDisciplineSummary);
  }

  createDiscipline(
    userId: string,
    body: DisciplineInput,
  ): Promise<LibraryDiscipline> {
    return this.prisma.discipline.create({
      select: libraryDisciplineSelect,
      data: {
        name: body.name.trim(),
        description: optionalText(body.description),
        category: body.category,
        userId,
      },
    });
  }

  async getDiscipline(userId: string, id: string): Promise<DisciplineDetail> {
    const access = await subscriptionAccess(this.prisma, userId);
    // Locked dogs stay out of the view but count in delete warnings, since
    // deleting cascades to their plans.
    const row = await this.prisma.discipline.findFirst({
      where: { id, userId },
      include: disciplineDetailInclude,
    });

    if (!row) throw new NotFoundException("Discipline not found");

    return toDisciplineDetail(
      row,
      access.isPlus ? undefined : (dogId) => dogId === access.activeDogId,
    );
  }

  async updateDiscipline(
    userId: string,
    id: string,
    body: DisciplineInput,
  ): Promise<LibraryDiscipline> {
    const [discipline] = await this.prisma.discipline.updateManyAndReturn({
      select: libraryDisciplineSelect,
      where: { id, userId },
      data: {
        name: body.name.trim(),
        description: optionalText(body.description),
        category: body.category,
      },
    });

    if (!discipline) throw new NotFoundException("Discipline not found");

    return discipline;
  }

  deleteDiscipline(userId: string, id: string): Promise<void> {
    const goals = { discipline: { id, userId } };
    return this.deleteKeepingHistory(
      { userId, exercises: { goal: goals }, goals },
      (tx) => tx.discipline.deleteMany({ where: { id, userId } }),
      "Discipline not found",
    );
  }

  async createGoal(
    userId: string,
    id: string,
    body: GoalInput,
  ): Promise<LibraryGoal> {
    const discipline = await this.prisma.discipline.findFirst({
      where: { id, userId },
      select: { id: true },
    });

    if (!discipline) throw new NotFoundException("Discipline not found");

    return this.prisma.goal.create({
      select: libraryGoalSelect,
      data: {
        name: body.name.trim(),
        criterion: optionalText(body.criterion),
        disciplineId: discipline.id,
      },
    });
  }

  async updateGoal(
    userId: string,
    id: string,
    body: GoalInput,
  ): Promise<LibraryGoal> {
    const [goal] = await this.prisma.goal.updateManyAndReturn({
      select: libraryGoalSelect,
      where: { id, discipline: { userId } },
      data: {
        name: body.name.trim(),
        criterion: optionalText(body.criterion),
      },
    });

    if (!goal) throw new NotFoundException("Goal not found");

    return goal;
  }

  deleteGoal(userId: string, id: string): Promise<void> {
    const goals = { id, discipline: { userId } };
    return this.deleteKeepingHistory(
      { userId, exercises: { goal: goals }, goals },
      (tx) => tx.goal.deleteMany({ where: goals }),
      "Goal not found",
    );
  }

  async createExercise(
    userId: string,
    id: string,
    body: ExerciseInput,
  ): Promise<LibraryExercise> {
    const goal = await this.prisma.goal.findFirst({
      where: { id, discipline: { userId } },
      select: { id: true },
    });

    if (!goal) throw new NotFoundException("Goal not found");

    return this.prisma.exercise.create({
      select: libraryExerciseSelect,
      data: {
        name: body.name.trim(),
        procedure: optionalText(body.procedure),
        ...(body.steps !== undefined
          ? { steps: exerciseSteps(body.steps) }
          : {}),
        goalId: goal.id,
        position: await nextExercisePosition(this.prisma, goal.id),
      },
    });
  }

  async reorderExercises(
    userId: string,
    id: string,
    exerciseIds: string[],
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const goal = await tx.goal.findFirst({
        where: { id, discipline: { userId } },
        select: { exercises: { select: { id: true } } },
      });

      if (!goal) throw new NotFoundException("Goal not found");

      // A stale list (an exercise added or deleted elsewhere) would leave
      // some exercises without a place, so the client has to reload first.
      const current = new Set(goal.exercises.map((exercise) => exercise.id));
      const matches =
        exerciseIds.length === current.size &&
        exerciseIds.every((exerciseId) => current.has(exerciseId));
      if (!matches) {
        throw new ConflictException(
          "exerciseIds must list every exercise of the goal",
        );
      }

      for (const [position, exerciseId] of exerciseIds.entries()) {
        await tx.exercise.updateMany({
          where: { id: exerciseId, goalId: id },
          data: { position },
        });
      }
    });
  }

  async updateExercise(
    userId: string,
    id: string,
    body: ExerciseInput,
  ): Promise<LibraryExercise> {
    const [exercise] = await this.prisma.exercise.updateManyAndReturn({
      select: libraryExerciseSelect,
      where: { id, goal: { discipline: { userId } } },
      data: {
        name: body.name.trim(),
        procedure: optionalText(body.procedure),
        ...(body.steps !== undefined
          ? { steps: exerciseSteps(body.steps) }
          : {}),
      },
    });

    if (!exercise) throw new NotFoundException("Exercise not found");

    return exercise;
  }

  deleteExercise(userId: string, id: string): Promise<void> {
    const where = { id, goal: { discipline: { userId } } };
    return this.deleteKeepingHistory(
      { userId, exercises: where },
      (tx) => tx.exercise.deleteMany({ where }),
      "Exercise not found",
    );
  }

  /** Every library delete goes through here, so training history survives:
   * 409 `hasHistory` when any affected exercise or goal has history (#155). */
  private async deleteKeepingHistory(
    scope: HistoryScope,
    remove: (tx: Prisma.TransactionClient) => Promise<{ count: number }>,
    notFound: string,
  ): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        // Hold off goal and exercise status writes (they take the same
        // account lock) and video uploads until the delete is decided.
        await lockSubscription(tx, scope.userId);
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(${VIDEO_ADMISSION_LOCK})::text AS locked`;
        const { hasHistory: found, deletableUndoIds } = await this.findHistory(
          tx,
          scope,
        );
        if (found) throw hasHistory();
        // Plans not yet trained and expired undos go with the item; their
        // videos lose the exercise, so the video worker removes them. A
        // session completed or deleted with undo meanwhile isn't removed
        // here and trips the foreign key.
        await tx.scheduledExercise.deleteMany({
          where: {
            exercise: scope.exercises,
            NOT: trainingHistory,
            OR: [{ undoToken: null }, { id: { in: deletableUndoIds } }],
          },
        });
        const { count } = await remove(tx);
        if (count === 0) throw new NotFoundException(notFound);
      }, LIBRARY_DELETE_TRANSACTION);
    } catch (error) {
      // The locks are short-lived; a delete still waiting gives up and asks
      // the handler to try again.
      if (isTransactionTimeout(error)) throw changedMeanwhile();
      if (!isForeignKeyViolation(error)) throw error;
      // A plan created meanwhile trips the key too: only history says why.
      if ((await this.findHistory(this.prisma, scope)).hasHistory)
        throw hasHistory();
      throw changedMeanwhile();
    }
  }

  private async findHistory(
    db: Prisma.TransactionClient,
    { exercises, goals }: HistoryScope,
  ) {
    const [session, goal, mastered, undoRows] = await Promise.all([
      db.scheduledExercise.findFirst({
        where: { exercise: exercises, ...trainingHistory },
        select: { id: true },
      }),
      goals
        ? db.dogGoal.findFirst({
            where: { goal: goals, ...completedGoal },
            select: { dogId: true },
          })
        : null,
      db.dogExercise.findFirst({
        where: { exercise: exercises, ...masteredExercise },
        select: { dogId: true },
      }),
      db.scheduledExercise.findMany({
        where: { exercise: exercises, undoToken: { not: null } },
        select: {
          id: true,
          undoState: true,
          deletedAt: true,
          videos: { where: visibleVideo, select: { id: true }, take: 1 },
        },
      }),
    ]);
    return libraryDelete(
      Boolean(session ?? goal ?? mastered),
      undoRows.map(({ videos, ...row }) => ({
        ...row,
        hasVideo: videos.length > 0,
      })),
    );
  }
}
