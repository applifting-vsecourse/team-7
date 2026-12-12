import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { libraryDisciplineSelect } from "@/core/prisma/library.select";
import { PrismaService } from "@/core/prisma/prisma.service";
import type { Prisma } from "@/generated/prisma/client";
import { DogAvatarsService } from "@/modules/dogs/avatars/avatars.service";
import type {
  DogDetails,
  DogInput,
  DogListItem,
  DogProfile,
} from "@/modules/dogs/domain/dog-details";
import { dogDisciplineProgress } from "@/modules/dogs/domain/dog-discipline-progress";
import { findActiveDog } from "@/modules/dogs/domain/owned-dog";
import { recordAnalyticsEvent } from "@/shared/analytics/analytics-events";
import type {
  DisciplineInput,
  LibraryDiscipline,
} from "@/shared/domain/library";
import {
  assertDogAccess,
  lockSubscription,
  subscriptionAccess,
  subscriptionRequired,
} from "@/shared/subscription/subscription-access";
import { dogLimit } from "@/shared/subscription/subscription.constants";
import { optionalText } from "@/shared/utils/optional-text";

const dogDetailsSelect = {
  id: true,
  name: true,
  breed: true,
  birthDate: true,
  avatarVersion: true,
  userId: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.DogSelect;

/** Absent optional fields stay unchanged on update; blank ones are cleared. */
function dogFields({ name, breed, birthDate }: DogInput) {
  return {
    name: name.trim(),
    ...(breed !== undefined && { breed: optionalText(breed) }),
    ...(birthDate !== undefined && {
      birthDate: birthDate ? new Date(birthDate) : null,
    }),
  };
}

@Injectable()
export class DogsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly avatars: DogAvatarsService,
  ) {}

  async getDogs(userId: string): Promise<DogListItem[]> {
    const access = await subscriptionAccess(this.prisma, userId);
    const dogs = await this.prisma.dog.findMany({
      where: { userId, archivedAt: null },
      select: dogDetailsSelect,
    });
    return dogs.map((dog) =>
      access.isPlus || dog.id === access.activeDogId
        ? dog
        : {
            id: dog.id,
            name: dog.name,
            avatarVersion: dog.avatarVersion,
            locked: true,
          },
    );
  }

  async getArchivedDogs(userId: string): Promise<DogListItem[]> {
    const access = await subscriptionAccess(this.prisma, userId);
    const dogs = await this.prisma.dog.findMany({
      where: { userId, archivedAt: { not: null } },
      orderBy: { archivedAt: "desc" },
      select: dogDetailsSelect,
    });
    return dogs.map((dog) =>
      access.isPlus
        ? dog
        : {
            id: dog.id,
            name: dog.name,
            avatarVersion: dog.avatarVersion,
            archivedAt: dog.archivedAt,
            locked: true,
          },
    );
  }

  async getDog(userId: string, id: string): Promise<DogProfile> {
    await assertDogAccess(this.prisma, userId, id);
    const now = new Date();
    const since = new Date(now.getTime() - 30 * 86400000);
    const dog = await this.prisma.dog.findFirst({
      where: { id, userId },
      select: {
        ...dogDetailsSelect,
        disciplines: {
          select: {
            discipline: { select: { id: true, name: true, description: true } },
          },
          orderBy: { createdAt: "asc" },
        },
        goals: {
          select: {
            goal: { select: { disciplineId: true } },
            status: true,
            _count: { select: { exercises: true } },
          },
        },
      },
    });
    if (!dog) throw new NotFoundException("Dog not found");
    const { disciplines, goals, ...details } = dog;
    const disciplineIds = disciplines.map((item) => item.discipline.id);
    const trainingWhere = {
      dogId: id,
      deletedAt: null,
      completedAt: { not: null, lte: now },
      exercise: { goal: { disciplineId: { in: disciplineIds } } },
    };
    const [recentRatings, latestTrainings, exercises] = await Promise.all([
      this.prisma.scheduledExercise.groupBy({
        by: ["exerciseId"],
        where: { ...trainingWhere, completedAt: { gte: since, lte: now } },
        _sum: { rating: true, successfulAttempts: true, totalAttempts: true },
        _count: { rating: true },
      }),
      this.prisma.scheduledExercise.groupBy({
        by: ["exerciseId"],
        where: trainingWhere,
        _max: { completedAt: true },
      }),
      this.prisma.exercise.findMany({
        where: { goal: { disciplineId: { in: disciplineIds } } },
        select: { id: true, goal: { select: { disciplineId: true } } },
      }),
    ]);
    return {
      ...details,
      disciplines: dogDisciplineProgress({
        disciplines,
        goals,
        exercises,
        recent: recentRatings.map(({ exerciseId, _sum, _count }) => ({
          exerciseId,
          ratingSum: _sum.rating ?? 0,
          ratingCount: _count.rating,
          successfulAttempts: _sum.successfulAttempts,
          totalAttempts: _sum.totalAttempts,
        })),
        latest: latestTrainings.map(({ exerciseId, _max }) => ({
          exerciseId,
          completedAt: _max.completedAt,
        })),
      }),
    };
  }

  createDiscipline(
    userId: string,
    id: string,
    body: DisciplineInput,
  ): Promise<LibraryDiscipline> {
    return this.prisma.$transaction(async (tx) => {
      const dog = await findActiveDog(tx, userId, id);
      return tx.discipline.create({
        select: libraryDisciplineSelect,
        data: {
          name: body.name.trim(),
          description: optionalText(body.description),
          category: body.category,
          userId,
          dogs: { create: { dogId: dog.id } },
        },
      });
    });
  }

  async archiveDog(userId: string, id: string): Promise<DogDetails> {
    return this.prisma.$transaction(async (tx) => {
      await lockSubscription(tx, userId);
      // Archiving a locked dog is allowed on Free: it only tidies up the list.
      const owned = await tx.dog.findFirst({
        where: { id, userId },
        select: { id: true },
      });
      if (!owned) throw new NotFoundException("Dog not found");
      // On Free the active dog stays the active dog until Plus is renewed.
      // Any other dog, archived ones included, could take its place (archive
      // this one, restore that one), so archiving it is refused.
      const access = await subscriptionAccess(tx, userId);
      if (
        !access.isPlus &&
        access.activeDogId === id &&
        (await tx.dog.count({ where: { userId, id: { not: id } } })) > 0
      )
        throw subscriptionRequired("activeDogArchive");
      // The archivedAt condition keeps a concurrent archive from overwriting the date.
      const [dog] = await tx.dog.updateManyAndReturn({
        where: { id, userId, archivedAt: null },
        data: { archivedAt: new Date() },
        select: dogDetailsSelect,
      });
      if (!dog) throw new ConflictException("Dog is already archived");
      return dog;
    });
  }

  async restoreDog(userId: string, id: string): Promise<DogDetails> {
    return this.prisma.$transaction(async (tx) => {
      await lockSubscription(tx, userId);
      const owned = await tx.dog.findFirst({
        where: { id, userId },
        select: { archivedAt: true },
      });
      if (!owned) throw new NotFoundException("Dog not found");
      if (!owned.archivedAt) throw new ConflictException("Dog is not archived");
      await this.assertDogCapacity(tx, userId);
      const [dog] = await tx.dog.updateManyAndReturn({
        where: { id, userId, archivedAt: { not: null } },
        data: { archivedAt: null },
        select: dogDetailsSelect,
      });
      if (!dog) throw new ConflictException("Dog is not archived");
      return dog;
    });
  }

  async createDog(
    userId: string,
    body: DogInput,
    avatarBuffer?: Buffer,
  ): Promise<DogDetails> {
    const avatar = avatarBuffer
      ? await this.avatars.prepareAvatar(avatarBuffer)
      : {};
    return this.prisma.$transaction(async (tx) => {
      await lockSubscription(tx, userId);
      await this.assertDogCapacity(tx, userId);
      const dog = await tx.dog.create({
        data: { ...dogFields(body), userId, ...avatar },
        select: dogDetailsSelect,
      });
      await recordAnalyticsEvent(tx, userId, "dog_created");
      return dog;
    });
  }

  private async assertDogCapacity(
    tx: Prisma.TransactionClient,
    userId: string,
  ): Promise<void> {
    const access = await subscriptionAccess(tx, userId);
    if (
      (await tx.dog.count({
        where: { userId, archivedAt: null },
      })) >= dogLimit(access.isPlus)
    )
      throw subscriptionRequired("dogLimit");
  }

  async updateDog(
    userId: string,
    id: string,
    body: DogInput,
  ): Promise<DogDetails> {
    await findActiveDog(this.prisma, userId, id);
    const [dog] = await this.prisma.dog.updateManyAndReturn({
      where: { id, userId, archivedAt: null },
      data: dogFields(body),
      select: dogDetailsSelect,
    });

    if (!dog) throw new ConflictException("Dog is archived");

    return dog;
  }

  async deleteDog(userId: string, id: string): Promise<void> {
    // Deleting is allowed for locked and archived dogs on Free too.
    const { count } = await this.prisma.dog.deleteMany({
      where: { id, userId },
    });

    if (count === 0) throw new NotFoundException("Dog not found");
  }
}
