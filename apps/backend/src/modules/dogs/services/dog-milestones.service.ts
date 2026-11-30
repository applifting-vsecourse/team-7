import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "@/core/prisma/prisma.service";
import { recapYear, yearRecap } from "@/modules/dogs/domain/year-recap";
import { localDayOf } from "@/shared/domain/local-calendar";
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

  /**
   * US-016: the dog's year in numbers for the Spotify-style recap, offered in
   * December and January with enough trainings; otherwise `recap` is null.
   */
  async yearRecap(userId: string, dogId: string, timeZone: string) {
    await assertDogAccess(this.prisma, userId, dogId);
    const dog = await this.prisma.dog.findFirst({
      where: { id: dogId, userId },
      select: { id: true },
    });
    if (!dog) throw new NotFoundException("Dog not found");
    const now = new Date();
    const dayOf = localDayOf(timeZone);
    const year = recapYear(dayOf(now));
    if (year === null) return { recap: null };
    // UTC padding covers the local new year in every time zone.
    const from = new Date(Date.UTC(year, 0, 1) - 86400000);
    const to = new Date(Date.UTC(year + 1, 0, 1) + 86400000);
    const [completions, goals] = await Promise.all([
      this.prisma.scheduledExercise.findMany({
        where: {
          dogId,
          deletedAt: null,
          completedAt: { gte: from, lt: to, lte: now },
        },
        select: {
          exercise: { select: { id: true, name: true } },
          completedAt: true,
          durationMinutes: true,
          successfulAttempts: true,
          totalAttempts: true,
        },
        orderBy: { completedAt: "asc" },
      }),
      this.prisma.dogGoal.findMany({
        where: {
          dogId,
          status: "completed",
          completedAt: { gte: from, lt: to },
        },
        select: {
          completedAt: true,
          goal: { select: { id: true, name: true } },
        },
        orderBy: { completedAt: "asc" },
      }),
    ]);
    const hour = new Intl.DateTimeFormat("en", {
      timeZone,
      hour: "numeric",
      hourCycle: "h23",
    });
    return {
      recap: yearRecap(
        year,
        completions.map((record) => ({
          ...record,
          completedAt: record.completedAt!,
        })),
        goals.map(({ goal, completedAt }) => ({
          ...goal,
          completedAt: completedAt!,
        })),
        { dayOf, hourOf: (date) => Number(hour.format(date)) },
      ),
    };
  }
}
