import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "@/core/prisma/prisma.service";
import type { Prisma } from "@/generated/prisma/client";
import { DogAvatarsService } from "@/modules/dogs/avatars/avatars.service";
import type {
  SharedDog,
  SharedExerciseDetail,
  SharedExerciseInfo,
} from "@/modules/sharing/domain/shared-dog";
import { dogExerciseOrder } from "@/shared/domain/exercise-order";
import { readExerciseSteps } from "@/shared/domain/exercise-steps";

const DAY_MS = 86400000;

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

type Rating = { total: number; count: number };
const average = (rating: Rating | undefined) =>
  rating?.count ? rating.total / rating.count : null;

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
    // A discipline without assigned goals is neither shown nor counted.
    const withGoals = new Set(dogGoals.map(({ goal }) => goal.disciplineId));
    const disciplines = dogDisciplines
      .map(({ discipline }) => discipline)
      .filter(({ id }) => withGoals.has(id));
    const disciplineIds = disciplines.map(({ id }) => id);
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

    const disciplineByExercise = new Map(
      libraryExercises.map(({ id, goal }) => [id, goal.disciplineId]),
    );
    const ratings = new Map<string, Rating>();
    const overall: Rating = { total: 0, count: 0 };
    for (const { exerciseId, _sum, _count } of recentRatings) {
      const disciplineId = disciplineByExercise.get(exerciseId ?? "");
      if (!disciplineId) continue;
      const rating = ratings.get(disciplineId) ?? { total: 0, count: 0 };
      rating.total += _sum.rating ?? 0;
      rating.count += _count.rating;
      ratings.set(disciplineId, rating);
      overall.total += _sum.rating ?? 0;
      overall.count += _count.rating;
    }
    const lastTraining = new Map(
      latestTrainings.map((training) => [
        training.exerciseId,
        {
          completedAt: training.completedAt!,
          rating: training.rating,
          successfulAttempts: training.successfulAttempts,
          totalAttempts: training.totalAttempts,
          note: training.note,
        },
      ]),
    );

    const sections = disciplines.map((discipline) => {
      const goals = dogGoals
        .filter(({ goal }) => goal.disciplineId === discipline.id)
        .map(({ status, goal, exercises }) => ({
          id: goal.id,
          name: goal.name,
          status,
          exercises: exercises.map(({ status, exercise }) => ({
            id: exercise.id,
            name: exercise.name,
            status,
            lastTraining: lastTraining.get(exercise.id) ?? null,
          })),
        }));
      return {
        id: discipline.id,
        name: discipline.name,
        goalCount: goals.length,
        completedGoalCount: goals.filter(({ status }) => status === "completed")
          .length,
        averageRating: average(ratings.get(discipline.id)),
        goals,
      };
    });

    const isOwner = viewerId !== null && viewerId === dog.userId;
    return {
      viewer: { isOwner, dogId: isOwner ? dog.id : null },
      handler: { name: dog.user.name },
      dog: {
        name: dog.name,
        breed: dog.breed,
        birthDate: dog.birthDate,
        avatarVersion: dog.avatarVersion,
      },
      stats: {
        disciplineCount: sections.length,
        goalCount: sections.reduce((sum, item) => sum + item.goalCount, 0),
        completedGoalCount: sections.reduce(
          (sum, item) => sum + item.completedGoalCount,
          0,
        ),
        averageRating: average(overall),
      },
      disciplines: sections,
    };
  }

  /** Same shape as the owner's `GET dogs/:dogId/exercises/:exerciseId`. */
  async getExercise(
    token: string,
    exerciseId: string,
  ): Promise<SharedExerciseDetail> {
    const {
      id: dogId,
      name,
      avatarVersion,
      archivedAt,
    } = await this.findSharedDog(token);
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
        dogId: true,
        exerciseId: true,
        startsAt: true,
        durationMinutes: true,
        rating: true,
        successfulAttempts: true,
        totalAttempts: true,
        elapsedSeconds: true,
        note: true,
        completedAt: true,
        dog: { select: { id: true, name: true, avatarVersion: true } },
        exercise: { select: exerciseSelect },
      },
      orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    });
    const paused =
      assignment.status === "paused" || assignment.dogGoal.status === "paused";
    return {
      dog: { id: dogId, name, avatarVersion, archivedAt },
      exercise: {
        ...toSharedExercise(assignment.exercise),
        assigned: true,
        status: assignment.status,
        goalStatus: assignment.dogGoal.status,
      },
      events: events.map((event) => ({
        id: event.id,
        kind: "exercise",
        dogId: event.dogId,
        exerciseId: event.exerciseId!,
        startsAt: event.startsAt,
        durationMinutes: event.durationMinutes,
        rating: event.rating,
        successfulAttempts: event.successfulAttempts,
        totalAttempts: event.totalAttempts,
        elapsedSeconds: event.elapsedSeconds,
        note: event.note,
        completedAt: event.completedAt!,
        dog: {
          id: event.dog.id,
          name: event.dog.name,
          avatarVersion: event.dog.avatarVersion,
        },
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
