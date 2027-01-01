import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "@/core/prisma/prisma.service";
import type { Prisma } from "@/generated/prisma/client";
import { DogAvatarsService } from "@/modules/dogs/avatars/avatars.service";
import type {
  SharedDog,
  SharedExerciseDetail,
  SharedExerciseInfo,
} from "@/modules/sharing/domain/shared-dog";
import { sharedSummary } from "@/modules/sharing/domain/shared-summary";
import { analyticsActor } from "@/shared/analytics/analytics-events";
import { dogExerciseOrder } from "@/shared/domain/exercise-order";
import { readExerciseSteps } from "@/shared/domain/exercise-steps";

const DAY_MS = 86400000;
/** Stands in for the dog's ID in the public exercise detail. */
const HIDDEN_DOG_ID = "";

const goalSelect = {
  id: true,
  name: true,
  discipline: { select: { id: true, name: true } },
} as const;

const exerciseSelect = {
  id: true,
  name: true,
  procedure: true,
  steps: true,
  goal: { select: goalSelect },
} as const;

type ExerciseRow = Prisma.ExerciseGetPayload<{
  select: typeof exerciseSelect;
}>;

/** The exercise as a public response: listed fields only. */
const toSharedExercise = (exercise: ExerciseRow): SharedExerciseInfo => ({
  id: exercise.id,
  name: exercise.name,
  procedure: exercise.procedure,
  steps: readExerciseSteps(exercise.steps),
  goal: {
    id: exercise.goal.id,
    name: exercise.goal.name,
    discipline: {
      id: exercise.goal.discipline.id,
      name: exercise.goal.discipline.name,
    },
  },
});

/** Completed exercise trainings, the only ones a shared link ever shows. */
const completedTraining = (dogId: string) =>
  ({
    dogId,
    kind: "exercise",
    deletedAt: null,
    completedAt: { not: null },
  }) satisfies Prisma.ScheduledExerciseWhereInput;

/**
 * The public, read-only view behind a share token. It never checks the plan:
 * links of archived or locked dogs keep working until revoked. Every unknown
 * token is a plain 404, so the response never tells whether a link existed.
 */
@Injectable()
export class SharedDogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly avatars: DogAvatarsService,
  ) {}

  async recordVisit(token: string, type: "opened" | "clicked") {
    const share = await this.prisma.dogShare.findUnique({
      where: { token },
      select: { id: true },
    });
    if (!share) throw new NotFoundException("Not found");
    const { id } = await this.prisma.sharedPageEvent.create({
      data: { type, linkHash: analyticsActor("share:" + share.id) },
      select: { id: true },
    });
    return id;
  }

  async getSummary(token: string, viewerId: string | null): Promise<SharedDog> {
    const dog = await this.findSharedDog(token);
    const now = new Date();
    const since = new Date(now.getTime() - 30 * DAY_MS);
    const [dogDisciplines, dogGoals] = await Promise.all([
      this.prisma.dogDiscipline.findMany({
        where: { dogId: dog.id },
        orderBy: { createdAt: "asc" },
        select: { discipline: { select: { id: true, name: true } } },
      }),
      this.prisma.dogGoal.findMany({
        where: { dogId: dog.id },
        orderBy: [{ createdAt: "asc" }, { goalId: "asc" }],
        select: {
          status: true,
          goal: { select: { id: true, name: true, disciplineId: true } },
          exercises: {
            orderBy: dogExerciseOrder,
            select: {
              status: true,
              exercise: { select: { id: true, name: true } },
            },
          },
        },
      }),
    ]);
    // Only disciplines with assigned goals are shown, so only they are queried.
    const withGoals = new Set(dogGoals.map(({ goal }) => goal.disciplineId));
    const disciplineIds = dogDisciplines
      .map(({ discipline }) => discipline.id)
      .filter((id) => withGoals.has(id));
    const exerciseIds = dogGoals.flatMap(({ exercises }) =>
      exercises.map(({ exercise }) => exercise.id),
    );
    const [recentRatings, latestTrainings, libraryExercises] =
      await Promise.all([
        this.prisma.scheduledExercise.groupBy({
          by: ["exerciseId"],
          where: {
            ...completedTraining(dog.id),
            completedAt: { gte: since, lte: now },
            exercise: { goal: { disciplineId: { in: disciplineIds } } },
          },
          _sum: { rating: true },
          _count: { rating: true },
        }),
        // One row per exercise: its latest completed training.
        this.prisma.scheduledExercise.findMany({
          where: {
            ...completedTraining(dog.id),
            completedAt: { not: null, lte: now },
            exerciseId: { in: exerciseIds },
          },
          distinct: ["exerciseId"],
          orderBy: [
            { exerciseId: "asc" },
            { completedAt: "desc" },
            { id: "desc" },
          ],
          select: {
            exerciseId: true,
            completedAt: true,
            rating: true,
            successfulAttempts: true,
            totalAttempts: true,
            note: true,
          },
        }),
        // Ratings count every exercise of the discipline, like the dog profile.
        this.prisma.exercise.findMany({
          where: { goal: { disciplineId: { in: disciplineIds } } },
          select: { id: true, goal: { select: { disciplineId: true } } },
        }),
      ]);

    return sharedSummary({
      dog: {
        id: dog.id,
        userId: dog.userId,
        handlerName: dog.user.name,
        name: dog.name,
        breed: dog.breed,
        birthDate: dog.birthDate,
        avatarVersion: dog.avatarVersion,
      },
      viewerId,
      disciplines: dogDisciplines.map(({ discipline }) => discipline),
      goals: dogGoals,
      recentRatings: recentRatings.map(({ exerciseId, _sum, _count }) => ({
        exerciseId,
        total: _sum.rating ?? 0,
        count: _count.rating,
      })),
      latestTrainings: latestTrainings.map((training) => ({
        ...training,
        completedAt: training.completedAt!,
      })),
      libraryExercises: libraryExercises.map(({ id, goal }) => ({
        id,
        disciplineId: goal.disciplineId,
      })),
    });
  }

  /** Same shape as the owner's `GET dogs/:dogId/exercises/:exerciseId`. */
  async getExercise(
    token: string,
    exerciseId: string,
  ): Promise<SharedExerciseDetail> {
    const { id: dogId, name } = await this.findSharedDog(token);
    const assignment = await this.prisma.dogExercise.findUnique({
      where: { dogId_exerciseId: { dogId, exerciseId } },
      select: {
        status: true,
        dogGoal: { select: { status: true } },
        exercise: { select: exerciseSelect },
      },
    });
    if (!assignment) throw new NotFoundException("Exercise not found");
    const events = await this.prisma.scheduledExercise.findMany({
      where: { ...completedTraining(dogId), exerciseId },
      select: {
        id: true,
        kind: true,
        exerciseId: true,
        startsAt: true,
        durationMinutes: true,
        rating: true,
        successfulAttempts: true,
        totalAttempts: true,
        elapsedSeconds: true,
        note: true,
        completedAt: true,
        exercise: { select: exerciseSelect },
      },
      orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    });
    const paused =
      assignment.status === "paused" || assignment.dogGoal.status === "paused";
    // The dog's ID and archive state stay private (see sharedSummary). The
    // avatar URL needs the ID, so the photo comes from the summary instead.
    const dog = { id: HIDDEN_DOG_ID, name, avatarVersion: null };
    return {
      dog: { ...dog, archivedAt: null },
      exercise: {
        ...toSharedExercise(assignment.exercise),
        assigned: true,
        status: assignment.status,
        goalStatus: assignment.dogGoal.status,
      },
      events: events.map((event) => ({
        id: event.id,
        kind: "exercise",
        dogId: HIDDEN_DOG_ID,
        exerciseId: event.exerciseId!,
        startsAt: event.startsAt,
        durationMinutes: event.durationMinutes,
        rating: event.rating,
        successfulAttempts: event.successfulAttempts,
        totalAttempts: event.totalAttempts,
        elapsedSeconds: event.elapsedSeconds,
        note: event.note,
        completedAt: event.completedAt!,
        dog,
        exercise: toSharedExercise(event.exercise!),
        paused,
        // Videos are never shared.
        hasVideo: false,
      })),
    };
  }

  async getAvatar(token: string) {
    const dog = await this.findSharedDog(token);
    return this.avatars.getSharedAvatar(dog.id);
  }

  private async findSharedDog(token: string) {
    const share = await this.prisma.dogShare.findUnique({
      where: { token },
      select: {
        dog: {
          select: {
            id: true,
            userId: true,
            name: true,
            breed: true,
            birthDate: true,
            avatarVersion: true,
            archivedAt: true,
            user: { select: { name: true } },
          },
        },
      },
    });
    if (!share) throw new NotFoundException("Not found");
    return share.dog;
  }
}
