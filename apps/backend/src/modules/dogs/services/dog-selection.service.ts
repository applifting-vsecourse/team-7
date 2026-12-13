import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { setTimeout as sleep } from "node:timers/promises";
import {
  libraryGoalSelect,
  libraryExerciseSelect,
} from "@/core/prisma/library.select";
import { PrismaService } from "@/core/prisma/prisma.service";
import { Prisma } from "@/generated/prisma/client";
import type {
  DogGoalSelection,
  DogDisciplineAssignment,
  DogDisciplineSelection,
  DogExerciseAssignment,
  DogGoalAssignment,
} from "@/modules/dogs/domain/dog-selection";
import { findActiveDog, findOwnedDog } from "@/modules/dogs/domain/owned-dog";
import { recordAnalyticsEvent } from "@/shared/analytics/analytics-events";
import type {
  DogExerciseStatus,
  DogGoalStatus,
} from "@/shared/domain/dog-training-status";
import {
  dogExerciseOrder,
  nextExercisePosition,
} from "@/shared/domain/exercise-order";
import { exerciseSteps } from "@/shared/domain/exercise-steps";
import type {
  GoalInput,
  ExerciseInput,
  LibraryGoal,
  LibraryExercise,
} from "@/shared/domain/library";
import {
  lockSubscription,
  subscriptionAccess,
  subscriptionRequired,
} from "@/shared/subscription/subscription-access";
import { FREE_GOAL_LIMIT } from "@/shared/subscription/subscription.constants";
import { optionalText } from "@/shared/utils/optional-text";

export type DogSelectionScope = {
  userId: string;
  dogId: string;
  disciplineId: string;
};

const disciplineAssignmentSelect = {
  dogId: true,
  disciplineId: true,
  createdAt: true,
} satisfies Prisma.DogDisciplineSelect;

const exerciseAssignmentSelect = {
  dogId: true,
  goalId: true,
  exerciseId: true,
  status: true,
  createdAt: true,
  exercise: { select: libraryExerciseSelect },
} satisfies Prisma.DogExerciseSelect;

const goalAssignmentSelect = {
  dogId: true,
  goalId: true,
  status: true,
  completedAt: true,
  createdAt: true,
  goal: { select: libraryGoalSelect },
  exercises: {
    select: exerciseAssignmentSelect,
    orderBy: dogExerciseOrder,
  },
} satisfies Prisma.DogGoalSelect;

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
    select: disciplineAssignmentSelect,
    where: { dogId_disciplineId: key },
  });
  if (existing) return existing;
  const created = await tx.dogDiscipline.create({
    data: key,
    select: disciplineAssignmentSelect,
  });
  await recordAnalyticsEvent(tx, scope.userId, "plan_created");
  return created;
}

@Injectable()
export class DogSelectionService {
  constructor(private readonly prisma: PrismaService) {}

  removeDiscipline(scope: DogSelectionScope): Promise<void> {
    return this.run(scope, async (tx) => {
      await tx.dogGoal.deleteMany({
        where: {
          dogId: scope.dogId,
          goal: { disciplineId: scope.disciplineId },
        },
      });
      await tx.dogDiscipline.deleteMany({
        where: { dogId: scope.dogId, disciplineId: scope.disciplineId },
      });
      await this.clearUnassignedSessions(tx, scope);
    });
  }

  createGoal(scope: DogSelectionScope, body: GoalInput): Promise<LibraryGoal> {
    return this.run(scope, async (tx) => {
      const goal = await tx.goal.create({
        select: libraryGoalSelect,
        data: {
          disciplineId: scope.disciplineId,
          name: body.name.trim(),
          criterion: optionalText(body.criterion),
        },
      });
      await this.replaceGoalInTransaction(tx, scope, {
        goalId: goal.id,
        exerciseIds: [],
      });
      return goal;
    });
  }

  createExercise(
    scope: DogSelectionScope,
    goalId: string,
    body: ExerciseInput,
  ): Promise<LibraryExercise> {
    return this.run(scope, async (tx) => {
      await this.getGoalInTransaction(tx, scope, goalId);
      const exercise = await tx.exercise.create({
        select: libraryExerciseSelect,
        data: {
          goalId,
          position: await nextExercisePosition(tx, goalId),
          name: body.name.trim(),
          procedure: optionalText(body.procedure),
          ...(body.steps !== undefined
            ? { steps: exerciseSteps(body.steps) }
            : {}),
        },
      });
      await this.addExerciseInTransaction(tx, scope, goalId, exercise.id);
      return exercise;
    });
  }

  getSelection(scope: DogSelectionScope): Promise<DogDisciplineSelection> {
    return this.read(scope, async (tx) => ({
      goals: await this.list(tx, scope),
    }));
  }

  replaceSelection(
    scope: DogSelectionScope,
    goals: DogGoalSelection[],
  ): Promise<DogDisciplineSelection> {
    return this.run(scope, (tx) => this.replace(tx, scope, goals));
  }

  getGoals(scope: DogSelectionScope): Promise<DogGoalAssignment[]> {
    return this.read(scope, (tx) => this.list(tx, scope));
  }

  addGoal(
    scope: DogSelectionScope,
    goal: DogGoalSelection,
  ): Promise<DogGoalAssignment> {
    return this.run(scope, (tx) => this.addGoalInTransaction(tx, scope, goal));
  }

  getGoal(
    scope: DogSelectionScope,
    goalId: string,
  ): Promise<DogGoalAssignment> {
    return this.read(scope, (tx) =>
      this.getGoalInTransaction(tx, scope, goalId),
    );
  }

  replaceGoal(
    scope: DogSelectionScope,
    goal: DogGoalSelection,
  ): Promise<DogGoalAssignment> {
    return this.run(scope, (tx) =>
      this.replaceGoalInTransaction(tx, scope, goal),
    );
  }

  setGoalStatus(
    scope: DogSelectionScope,
    goalId: string,
    status: DogGoalStatus,
  ): Promise<DogGoalAssignment> {
    return this.run(scope, (tx) =>
      this.setGoalStatusInTransaction(tx, scope, goalId, status),
    );
  }

  removeGoal(scope: DogSelectionScope, goalId: string): Promise<void> {
    return this.run(scope, (tx) =>
      this.removeGoalInTransaction(tx, scope, goalId),
    );
  }

  getExercises(
    scope: DogSelectionScope,
    goalId: string,
  ): Promise<DogExerciseAssignment[]> {
    return this.read(
      scope,
      async (tx) =>
        (await this.getGoalInTransaction(tx, scope, goalId)).exercises,
    );
  }

  addExercise(
    scope: DogSelectionScope,
    goalId: string,
    exerciseId: string,
  ): Promise<DogExerciseAssignment> {
    return this.run(scope, (tx) =>
      this.addExerciseInTransaction(tx, scope, goalId, exerciseId),
    );
  }

  getExercise(
    scope: DogSelectionScope,
    goalId: string,
    exerciseId: string,
  ): Promise<DogExerciseAssignment> {
    return this.read(scope, (tx) =>
      this.getExerciseInTransaction(tx, scope, goalId, exerciseId),
    );
  }

  setExerciseStatus(
    scope: DogSelectionScope,
    goalId: string,
    exerciseId: string,
    status: DogExerciseStatus,
  ): Promise<DogExerciseAssignment> {
    return this.run(scope, (tx) =>
      this.setExerciseStatusInTransaction(
        tx,
        scope,
        goalId,
        exerciseId,
        status,
      ),
    );
  }

  removeExercise(
    scope: DogSelectionScope,
    goalId: string,
    exerciseId: string,
  ): Promise<void> {
    return this.run(scope, (tx) =>
      this.removeExerciseInTransaction(tx, scope, goalId, exerciseId),
    );
  }

  /** Reads a selection; an archived dog's plan stays viewable. */
  private read<T>(
    scope: DogSelectionScope,
    action: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.run(scope, action, { allowArchived: true });
  }

  /** Adds a discipline, even one without goals, to the dog's plan. */
  assignDiscipline(scope: DogSelectionScope): Promise<DogDisciplineAssignment> {
    return this.run(scope, (tx) => assignDogDiscipline(tx, scope));
  }

  // Serialize selection writes so concurrent saves cannot produce a merged selection.
  private async run<T>(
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

  private async validateGoals(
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

  private list(tx: Prisma.TransactionClient, scope: DogSelectionScope) {
    return tx.dogGoal.findMany({
      where: this.where(scope),
      select: goalAssignmentSelect,
      orderBy: { createdAt: "asc" },
    });
  }

  private async getGoalInTransaction(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goalId: string,
  ) {
    const goal = await tx.dogGoal.findFirst({
      where: { ...this.where(scope), goalId },
      select: goalAssignmentSelect,
    });
    if (!goal) throw new NotFoundException("Dog goal not found");
    return goal;
  }

  private async clearUnassignedSessions(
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

  private async replaceGoalInTransaction(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goal: DogGoalSelection,
  ) {
    await this.validateGoals(tx, scope, [goal]);
    await this.writeGoal(tx, scope, goal);
    await this.clearUnassignedSessions(tx, scope);
    return this.getGoalInTransaction(tx, scope, goal.goalId);
  }

  private async replace(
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

  private async addGoalInTransaction(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goal: DogGoalSelection,
  ) {
    const existing = await tx.dogGoal.findFirst({
      where: { ...this.where(scope), goalId: goal.goalId },
    });
    if (existing)
      throw new ConflictException("Goal already assigned to this dog");
    return this.replaceGoalInTransaction(tx, scope, goal);
  }

  // Status changes leave the goal's exercises, results and scheduled trainings alone.
  private async setGoalStatusInTransaction(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goalId: string,
    status: DogGoalStatus,
  ) {
    const goal = await this.getGoalInTransaction(tx, scope, goalId);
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
      select: goalAssignmentSelect,
    });
  }

  private async setExerciseStatusInTransaction(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goalId: string,
    exerciseId: string,
    status: DogExerciseStatus,
  ) {
    await this.getExerciseInTransaction(tx, scope, goalId, exerciseId);
    return tx.dogExercise.update({
      where: { dogId_exerciseId: { dogId: scope.dogId, exerciseId } },
      data: { status },
      select: exerciseAssignmentSelect,
    });
  }

  private async removeGoalInTransaction(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goalId: string,
  ) {
    await this.getGoalInTransaction(tx, scope, goalId);
    // DogExercise rows cascade with the dog goal, without touching the library.
    await tx.dogGoal.delete({
      where: { dogId_goalId: { dogId: scope.dogId, goalId } },
    });
    await this.clearUnassignedSessions(tx, scope);
  }

  private async addExerciseInTransaction(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goalId: string,
    exerciseId: string,
  ) {
    await this.getGoalInTransaction(tx, scope, goalId);
    await this.validateGoals(tx, scope, [
      { goalId, exerciseIds: [exerciseId] },
    ]);
    return tx.dogExercise.upsert({
      where: { dogId_exerciseId: { dogId: scope.dogId, exerciseId } },
      create: { dogId: scope.dogId, goalId, exerciseId },
      update: {},
      select: exerciseAssignmentSelect,
    });
  }

  private async getExerciseInTransaction(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goalId: string,
    exerciseId: string,
  ) {
    const goal = await this.getGoalInTransaction(tx, scope, goalId);
    const exercise = goal.exercises.find(
      (item) => item.exerciseId === exerciseId,
    );
    if (!exercise) throw new NotFoundException("Dog exercise not found");
    return exercise;
  }

  private async removeExerciseInTransaction(
    tx: Prisma.TransactionClient,
    scope: DogSelectionScope,
    goalId: string,
    exerciseId: string,
  ) {
    await this.getExerciseInTransaction(tx, scope, goalId, exerciseId);
    await tx.dogExercise.delete({
      where: { dogId_exerciseId: { dogId: scope.dogId, exerciseId } },
    });
    await this.clearUnassignedSessions(tx, scope);
  }
}
