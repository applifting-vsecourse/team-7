import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { setTimeout as sleep } from "node:timers/promises";
import { PrismaService } from "@/core/prisma/prisma.service";
import {
  type DogExerciseStatus,
  type DogGoalStatus,
  Prisma,
} from "@/generated/prisma/client";
import type { DogGoalSelection } from "@/modules/dogs/domain/dog-selection";
import { findActiveDog, findOwnedDog } from "@/modules/dogs/domain/owned-dog";
import { recordAnalyticsEvent } from "@/shared/analytics/analytics-events";
import { dogExerciseOrder } from "@/shared/domain/exercise-order";
import {
  lockSubscription,
  subscriptionAccess,
  subscriptionRequired,
} from "@/shared/subscription/subscription-access";
import { FREE_GOAL_LIMIT } from "@/shared/subscription/subscription.constants";

export type DogSelectionScope = {
  userId: string;
  dogId: string;
  disciplineId: string;
};

const goalInclude = {
  goal: true,
  exercises: {
    include: { exercise: true },
    orderBy: dogExerciseOrder,
  },
} satisfies Prisma.DogGoalInclude;

// A failed query surfaces as P2034; a failed COMMIT as the raw driver error.
const isWriteConflict = (error: unknown) => {
  const e = error as {
    code?: string;
    cause?: { kind?: string };
  } | null;
  return e?.code === "P2034" || e?.cause?.kind === "TransactionWriteConflict";
};

/**
 * Adds the discipline to the dog's plan unless it is already there. Only a new
 * assignment counts as a created plan in product analytics (#39).
 */
export async function assignDogDiscipline(
  tx: Prisma.TransactionClient,
  scope: DogSelectionScope,
) {
  const key = { dogId: scope.dogId, disciplineId: scope.disciplineId };
  const existing = await tx.dogDiscipline.findUnique({
    where: { dogId_disciplineId: key },
  });
  if (existing) return existing;
  const created = await tx.dogDiscipline.create({ data: key });
  await recordAnalyticsEvent(tx, scope.userId, "plan_created");
  return created;
}

@Injectable()
export class DogSelectionService {
  constructor(private readonly prisma: PrismaService) {}

  /** Reads a selection; an archived dog's plan stays viewable. */
  read<T>(
    scope: DogSelectionScope,
    action: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.run(scope, action, { allowArchived: true });
  }

  /** Adds a discipline, even one without goals, to the dog's plan. */
  assignDiscipline(scope: DogSelectionScope) {
    return this.run(scope, (tx) => assignDogDiscipline(tx, scope));
  }

  // Serialize selection writes so concurrent saves cannot produce a merged selection.
  async run<T>(
    scope: DogSelectionScope,
    action: (tx: Prisma.TransactionClient) => Promise<T>,
    { allowArchived = false } = {},
  ): Promise<T> {
    const findDog = allowArchived ? findOwnedDog : findActiveDog;
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            if (!allowArchived) await lockSubscription(tx, scope.userId);
            await findDog(tx, scope.userId, scope.dogId);
            const discipline = await tx.discipline.findFirst({
              where: { id: scope.disciplineId, userId: scope.userId },
              select: { id: true },
            });
            if (!discipline)
              throw new NotFoundException("Discipline not found");
            if (allowArchived) return action(tx);
            const access = await subscriptionAccess(tx, scope.userId);
            const where = {
              dog: {
                userId: scope.userId,
                archivedAt: null,
                ...(!access.isPlus ? { id: access.activeDogId ?? "" } : {}),
              },
              status: "in_progress" as const,
            };
            const before = access.isPlus
              ? 0
              : await tx.dogGoal.count({ where });
            const beforeGoals = access.isPlus
              ? []
              : await tx.dogGoal.findMany({
                  where,
                  select: { dogId: true, goalId: true },
                });
            const result = await action(tx);
            if (!access.isPlus) {
              const after = await tx.dogGoal.count({ where });
              if (after > FREE_GOAL_LIMIT) {
                const afterGoals = await tx.dogGoal.findMany({
                  where,
                  select: { dogId: true, goalId: true },
                });
                const added = afterGoals.some(
                  (goal) =>
                    !beforeGoals.some(
                      (previous) =>
                        previous.dogId === goal.dogId &&
                        previous.goalId === goal.goalId,
                    ),
                );
                if (after > before || added)
                  throw subscriptionRequired("goalLimit");
              }
            }
            return result;
          },
          { isolationLevel: "Serializable" },
        );
      } catch (error) {
        if (isWriteConflict(error)) {
          // Postgres may flag unrelated saves (small tables lock whole), so
          // retry with a random, growing pause instead of colliding again.
          if (attempt < 4) {
            await sleep(Math.random() * 25 * 2 ** attempt);
            continue;
          }
          throw new ConflictException(
            "Selection changed concurrently; retry the request",
          );
        }
        throw error;
      }
    }
  }

  private where(scope: DogSelectionScope) {
    return { dogId: scope.dogId, goal: { disciplineId: scope.disciplineId } };
  }

  async validateGoals(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goals: DogGoalSelection[],
  ) {
    const library = await tx.goal.findMany({
      where: {
        disciplineId: scope.disciplineId,
        id: { in: goals.map((goal) => goal.goalId) },
      },
      select: { id: true, exercises: { select: { id: true } } },
    });
    for (const goal of goals) {
      const available = library.find((item) => item.id === goal.goalId);
      if (
        !available ||
        goal.exerciseIds.some(
          (id) => !available.exercises.some((exercise) => exercise.id === id),
        )
      ) {
        throw new BadRequestException(
          "Goals and exercises must belong to the specified discipline and goal",
        );
      }
    }
  }

  list(tx: Prisma.TransactionClient, scope: DogSelectionScope) {
    return tx.dogGoal.findMany({
      where: this.where(scope),
      include: goalInclude,
      orderBy: { createdAt: "asc" },
    });
  }

  async getGoal(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goalId: string,
  ) {
    const goal = await tx.dogGoal.findFirst({
      where: { ...this.where(scope), goalId },
      include: goalInclude,
    });
    if (!goal) throw new NotFoundException("Dog goal not found");
    return goal;
  }

  async clearUnassignedSessions(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
  ) {
    await tx.scheduledExercise.updateMany({
      where: {
        dogId: scope.dogId,
        completedAt: null,
        deletedAt: null,
        startsAt: { gte: new Date() },
        exercise: {
          goal: { disciplineId: scope.disciplineId },
          dogs: { none: { dogId: scope.dogId } },
        },
      },
      data: {
        deletedAt: new Date(),
        undoToken: null,
        undoState: Prisma.DbNull,
      },
    });
  }

  private async writeGoal(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goal: DogGoalSelection,
  ) {
    const { dogId } = scope;
    const { goalId, exerciseIds } = goal;
    await assignDogDiscipline(tx, scope);
    // An unchanged assignment retains its completion state and creation date.
    await tx.dogGoal.upsert({
      where: { dogId_goalId: { dogId, goalId } },
      create: { dogId, goalId },
      update: {},
    });
    await tx.dogExercise.deleteMany({
      where: { dogId, goalId, exerciseId: { notIn: exerciseIds } },
    });
    if (exerciseIds.length) {
      await tx.dogExercise.createMany({
        data: exerciseIds.map((exerciseId) => ({ dogId, goalId, exerciseId })),
        skipDuplicates: true,
      });
    }
  }

  async replaceGoal(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goal: DogGoalSelection,
  ) {
    await this.validateGoals(tx, scope, [goal]);
    await this.writeGoal(tx, scope, goal);
    await this.clearUnassignedSessions(tx, scope);
    return this.getGoal(tx, scope, goal.goalId);
  }

  async replace(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goals: DogGoalSelection[],
  ) {
    await this.validateGoals(tx, scope, goals);
    await tx.dogGoal.deleteMany({
      where: {
        ...this.where(scope),
        goalId: { notIn: goals.map((goal) => goal.goalId) },
      },
    });
    for (const goal of goals) await this.writeGoal(tx, scope, goal);
    await this.clearUnassignedSessions(tx, scope);
    return { goals: await this.list(tx, scope) };
  }

  async addGoal(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goal: DogGoalSelection,
  ) {
    const existing = await tx.dogGoal.findFirst({
      where: { ...this.where(scope), goalId: goal.goalId },
    });
    if (existing)
      throw new ConflictException("Goal already assigned to this dog");
    return this.replaceGoal(tx, scope, goal);
  }

  // Status changes leave the goal's exercises, results and scheduled trainings alone.
  async setGoalStatus(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goalId: string,
    status: DogGoalStatus,
  ) {
    const goal = await this.getGoal(tx, scope, goalId);
    // completedAt is set exactly while the goal is completed (DB check).
    if (status === "completed" && !goal.completedAt)
      await recordAnalyticsEvent(tx, scope.userId, "goal_completed");
    return tx.dogGoal.update({
      where: { dogId_goalId: { dogId: scope.dogId, goalId } },
      data: {
        status,
        completedAt:
          status === "completed" ? (goal.completedAt ?? new Date()) : null,
      },
      include: goalInclude,
    });
  }

  async setExerciseStatus(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goalId: string,
    exerciseId: string,
    status: DogExerciseStatus,
  ) {
    await this.getExercise(tx, scope, goalId, exerciseId);
    return tx.dogExercise.update({
      where: { dogId_exerciseId: { dogId: scope.dogId, exerciseId } },
      data: { status },
      include: { exercise: true },
    });
  }

  async removeGoal(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goalId: string,
  ) {
    await this.getGoal(tx, scope, goalId);
    // DogExercise rows cascade with the dog goal, without touching the library.
    await tx.dogGoal.delete({
      where: { dogId_goalId: { dogId: scope.dogId, goalId } },
    });
    await this.clearUnassignedSessions(tx, scope);
  }

  async addExercise(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goalId: string,
    exerciseId: string,
  ) {
    await this.getGoal(tx, scope, goalId);
    await this.validateGoals(tx, scope, [
      { goalId, exerciseIds: [exerciseId] },
    ]);
    return tx.dogExercise.upsert({
      where: { dogId_exerciseId: { dogId: scope.dogId, exerciseId } },
      create: { dogId: scope.dogId, goalId, exerciseId },
      update: {},
      include: { exercise: true },
    });
  }

  async getExercise(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goalId: string,
    exerciseId: string,
  ) {
    const goal = await this.getGoal(tx, scope, goalId);
    const exercise = goal.exercises.find(
      (item) => item.exerciseId === exerciseId,
    );
    if (!exercise) throw new NotFoundException("Dog exercise not found");
    return exercise;
  }

  async removeExercise(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goalId: string,
    exerciseId: string,
  ) {
    await this.getExercise(tx, scope, goalId, exerciseId);
    await tx.dogExercise.delete({
      where: { dogId_exerciseId: { dogId: scope.dogId, exerciseId } },
    });
    await this.clearUnassignedSessions(tx, scope);
  }
}
