import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "@/core/prisma/prisma.service";
import { milestones } from "@/shared/domain/milestones";
import { assertDogAccess } from "@/shared/subscription/subscription-access";

@Injectable()
export class DogMilestonesService {
  constructor(private readonly prisma: PrismaService) {}

  /** US-009: computed from history on every read; nothing is stored. */
  async get(userId: string, dogId: string) {
    await assertDogAccess(this.prisma, userId, dogId);
    const dog = await this.prisma.dog.findFirst({
      where: { id: dogId, userId },
      select: { id: true },
    });
    if (!dog) throw new NotFoundException("Dog not found");
    const now = new Date();
    const [completions, goals] = await Promise.all([
      this.prisma.scheduledExercise.findMany({
        where: { dogId, deletedAt: null, completedAt: { not: null, lte: now } },
        select: { completedAt: true },
        orderBy: { completedAt: "asc" },
      }),
      this.prisma.dogGoal.findMany({
        where: { dogId, status: "completed", completedAt: { not: null } },
        select: {
          completedAt: true,
          goal: { select: { id: true, name: true } },
        },
      }),
    ]);
    return milestones(
      completions.map(({ completedAt }) => completedAt!),
      goals.map(({ goal, completedAt }) => ({
        ...goal,
        completedAt: completedAt!,
      })),
      now,
    );
  }
}
