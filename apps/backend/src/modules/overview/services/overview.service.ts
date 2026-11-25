import { Injectable } from "@nestjs/common";
import { PrismaService } from "@/core/prisma/prisma.service";
import type { Prisma } from "@/generated/prisma/client";
import { trainingStats } from "@/modules/overview/domain/training-stats";
import { upcomingEvents } from "@/modules/overview/domain/upcoming-events";
import { weeklyStreak } from "@/modules/overview/domain/weekly-streak";
import { withEventFlags } from "@/shared/domain/event-videos";
import {
  dayMs,
  type LocalCalendar,
  localCalendar,
  shiftDay,
} from "@/shared/domain/local-calendar";
import { subscriptionAccess } from "@/shared/subscription/subscription-access";
import { NeglectedDisciplinesService } from "./neglected-disciplines.service";

type Scope = { userId: string; dogIds?: string[] };

@Injectable()
export class OverviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly neglected: NeglectedDisciplinesService,
  ) {}

  async get(
    userId: string,
    { timeZone, dogIds }: { timeZone: string; dogIds?: string[] },
  ) {
    const calendar = localCalendar(new Date(), timeZone);
    const access = await subscriptionAccess(this.prisma, userId);
    const visibleDogIds = access.isPlus
      ? dogIds
      : access.activeDogId &&
          (dogIds === undefined || dogIds.includes(access.activeDogId))
        ? [access.activeDogId]
        : [];
    const scope = { userId, dogIds: visibleDogIds };
    // The streak belongs to the handler: every visible dog, whatever the filter.
    const streakScope = {
      userId,
      dogIds: access.isPlus
        ? undefined
        : access.activeDogId
          ? [access.activeDogId]
          : [],
    };
    // One snapshot: a dog deleted meanwhile (e.g. in another tab) would
    // otherwise vanish between the queries and fail its required relations.
    return this.prisma.$transaction(
      async (tx) => {
        const [records, candidates, completions, plannable] = await Promise.all(
          [
            this.findRecords(tx, scope, calendar),
            this.findCandidates(tx, scope, calendar),
            this.findCompletions(tx, streakScope, calendar),
            this.neglected.findPlannable(userId, visibleDogIds, tx),
          ],
        );
        const stats = trainingStats(records, calendar);
        const streak = weeklyStreak(
          completions.map(({ completedAt }) => calendar.dayOf(completedAt!)),
          calendar.weekStart,
        );
        return {
          today: calendar.today,
          tomorrow: calendar.tomorrow,
          stats: {
            ...stats,
            streakWeeks: streak.weeks,
            streakPaused: streak.paused,
            // Free gets no real trend values; the locked charts use sample data.
            satisfactionHistory: access.isPlus ? stats.satisfactionHistory : [],
            successHistory: access.isPlus ? stats.successHistory : [],
            trendsLocked: !access.isPlus,
          },
          events: await withEventFlags(
            tx,
            userId,
            upcomingEvents(candidates, calendar),
          ),
          neglected: await this.neglected.rank(
            plannable,
            records,
            calendar,
            tx,
          ),
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }

  private where({ userId, dogIds }: Scope) {
    return {
      dog: { userId, archivedAt: null },
      deletedAt: null,
      ...(dogIds !== undefined && { dogId: { in: dogIds } }),
    };
  }

  /** Completions in the 42-day statistics window and open trainings this week. */
  private findRecords(
    db: Prisma.TransactionClient,
    scope: Scope,
    { now, streakStart, weekStart }: LocalCalendar,
  ) {
    // UTC padding covers local midnight in every time zone; exact days are checked later.
    const historyFrom = new Date(Date.parse(streakStart) - dayMs);
    const weekFrom = new Date(Date.parse(weekStart) - dayMs);
    const weekTo = new Date(Date.parse(shiftDay(weekStart, 7)) + dayMs);
    return db.scheduledExercise.findMany({
      where: {
        ...this.where(scope),
        OR: [
          { completedAt: { gte: historyFrom, lte: now } },
          { completedAt: null, startsAt: { gte: weekFrom, lt: weekTo } },
        ],
      },
      select: {
        dogId: true,
        dog: { select: { id: true, name: true } },
        startsAt: true,
        completedAt: true,
        durationMinutes: true,
        rating: true,
        successfulAttempts: true,
        totalAttempts: true,
        exercise: { select: { goal: { select: { disciplineId: true } } } },
      },
    });
  }

  /** Every completion up to now, for the weekly streak; history is small per handler. */
  private findCompletions(
    db: Prisma.TransactionClient,
    scope: Scope,
    { now }: LocalCalendar,
  ) {
    return db.scheduledExercise.findMany({
      where: { ...this.where(scope), completedAt: { not: null, lte: now } },
      select: { completedAt: true },
    });
  }

  /** Trainings that may fall in the today/tomorrow list, overdue ones included. */
  private findCandidates(
    db: Prisma.TransactionClient,
    scope: Scope,
    { now }: LocalCalendar,
  ) {
    return db.scheduledExercise.findMany({
      where: {
        ...this.where(scope),
        // A wide upper bound covers both local days even across a 25-hour DST day.
        // Exact local dates are filtered later. Overdue exercises have no lower bound.
        OR: [
          {
            completedAt: null,
            startsAt: { lt: new Date(now.getTime() + 3 * dayMs) },
          },
          {
            completedAt: {
              gte: new Date(now.getTime() - 2 * dayMs),
              lt: new Date(now.getTime() + 3 * dayMs),
            },
          },
        ],
      },
      omit: { undoToken: true, undoState: true, deletedAt: true },
      include: {
        dog: { select: { id: true, name: true, avatarVersion: true } },
        exercise: {
          select: {
            id: true,
            name: true,
            procedure: true,
            goal: {
              select: {
                id: true,
                name: true,
                discipline: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
      orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    });
  }
}
