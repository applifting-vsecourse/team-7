import { BadRequestException, Injectable } from "@nestjs/common";
import { PrismaService } from "@/core/prisma/prisma.service";
import type { Prisma } from "@/generated/prisma/client";
import {
  monthlyRecap,
  monthStart,
  previousMonth,
} from "@/modules/overview/domain/monthly-recap";
import { trainingStats } from "@/modules/overview/domain/training-stats";
import { upcomingEvents } from "@/modules/overview/domain/upcoming-events";
import {
  recapWeekStart,
  weeklyRecap,
} from "@/modules/overview/domain/weekly-recap";
import { weeklyStreak } from "@/modules/overview/domain/weekly-streak";
import { welcomeBack } from "@/modules/overview/domain/welcome-back";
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

  /** The dogs the overview filter selects among those the plan shows. */
  private visible(
    access: Awaited<ReturnType<typeof subscriptionAccess>>,
    dogIds?: string[],
  ) {
    return access.isPlus
      ? dogIds
      : access.activeDogId &&
          (dogIds === undefined || dogIds.includes(access.activeDogId))
        ? [access.activeDogId]
        : [];
  }

  /**
   * US-017: one month of the selected dogs' trainings for the overview's
   * month card, `month` = `YYYY-MM`; the current local month at most.
   */
  async month(
    userId: string,
    {
      timeZone,
      dogIds,
      month,
    }: { timeZone: string; dogIds?: string[]; month: string },
  ) {
    const calendar = localCalendar(new Date(), timeZone);
    const start = `${month}-01`;
    if (Number.isNaN(Date.parse(start)) || start > monthStart(calendar.today))
      throw new BadRequestException("Choose this month or an earlier one");
    const access = await subscriptionAccess(this.prisma, userId);
    const scope = { userId, dogIds: this.visible(access, dogIds) };
    const records = await this.findMonths(
      this.prisma,
      scope,
      previousMonth(start),
    );
    return monthlyRecap(records, start, calendar.dayOf);
  }

  async get(
    userId: string,
    { timeZone, dogIds }: { timeZone: string; dogIds?: string[] },
  ) {
    const calendar = localCalendar(new Date(), timeZone);
    const access = await subscriptionAccess(this.prisma, userId);
    const visibleDogIds = this.visible(access, dogIds);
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
        const recapStart = recapWeekStart(calendar);
        const [records, candidates, completions, plannable, recap] =
          await Promise.all([
            this.findRecords(tx, scope, calendar),
            this.findCandidates(tx, scope, calendar),
            this.findCompletions(tx, streakScope, calendar),
            this.neglected.findPlannable(userId, visibleDogIds, tx),
            // The recap follows the dog filter, like the week's numbers.
            this.findRecap(tx, scope, calendar, recapStart),
          ]);
        const stats = trainingStats(records, calendar);
        const streak = weeklyStreak(
          completions.map(({ completedAt }) => calendar.dayOf(completedAt!)),
          calendar.weekStart,
        );
        return {
          today: calendar.today,
          tomorrow: calendar.tomorrow,
          // US-011: last week's recap for the selected dogs, when it had a training.
          weeklyRecap: weeklyRecap(
            recap.completions,
            recap.planned.map(({ startsAt }) => calendar.dayOf(startsAt)),
            recapStart,
            calendar.dayOf,
          ),
          // US-013: after a pause, a welcome with one exercise to start with.
          welcomeBack: welcomeBack(completions, calendar),
          stats: {
            ...stats,
            streakWeeks: streak.weeks,
            streakPaused: streak.paused,
            // Free gets no real trend values; the locked charts use sample data.
            satisfactionHistory: access.isPlus ? stats.satisfactionHistory : [],
            successHistory: access.isPlus ? stats.successHistory : [],
            planHistory: access.isPlus ? stats.planHistory : [],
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

  /** Completions and open trainings in the 42-day statistics window, open ones up to this week's end. */
  private findRecords(
    db: Prisma.TransactionClient,
    scope: Scope,
    { now, streakStart, weekStart }: LocalCalendar,
  ) {
    // UTC padding covers local midnight in every time zone; exact days are checked later.
    const historyFrom = new Date(Date.parse(streakStart) - dayMs);
    const weekTo = new Date(Date.parse(shiftDay(weekStart, 7)) + dayMs);
    return db.scheduledExercise.findMany({
      where: {
        ...this.where(scope),
        OR: [
          { completedAt: { gte: historyFrom, lte: now } },
          { completedAt: null, startsAt: { gte: historyFrom, lt: weekTo } },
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
      select: {
        completedAt: true,
        dog: { select: { id: true, name: true } },
        exercise: { select: { id: true, name: true } },
        successfulAttempts: true,
        totalAttempts: true,
      },
      orderBy: { completedAt: "asc" },
    });
  }

  /**
   * The recap week's completions with eight weeks before it (for the biggest
   * gain) and everything planned in the week after it.
   */
  private async findRecap(
    db: Prisma.TransactionClient,
    scope: Scope,
    { now }: LocalCalendar,
    weekStart: string,
  ) {
    const from = new Date(Date.parse(shiftDay(weekStart, -56)) - dayMs);
    const nextWeek = shiftDay(weekStart, 7);
    const [completions, planned] = await Promise.all([
      db.scheduledExercise.findMany({
        where: {
          ...this.where(scope),
          completedAt: { gte: from, lte: now },
        },
        select: {
          dogId: true,
          dog: { select: { id: true, name: true } },
          exerciseId: true,
          exercise: { select: { id: true, name: true } },
          completedAt: true,
          durationMinutes: true,
          successfulAttempts: true,
          totalAttempts: true,
        },
        orderBy: { completedAt: "asc" },
      }),
      db.scheduledExercise.findMany({
        where: {
          ...this.where(scope),
          startsAt: {
            gte: new Date(Date.parse(nextWeek) - dayMs),
            lt: new Date(Date.parse(shiftDay(nextWeek, 7)) + dayMs),
          },
        },
        select: { startsAt: true },
      }),
    ]);
    return { completions, planned };
  }

  /**
   * Completions in the two months from `from` (`YYYY-MM-01`), padded a day
   * either side for local time.
   */
  private findMonths(db: Prisma.TransactionClient, scope: Scope, from: string) {
    const end = monthStart(shiftDay(monthStart(shiftDay(from, 31)), 31));
    return db.scheduledExercise.findMany({
      where: {
        ...this.where(scope),
        completedAt: {
          gte: new Date(Date.parse(from) - dayMs),
          lt: new Date(Date.parse(end) + dayMs),
          lte: new Date(),
        },
      },
      select: {
        exercise: { select: { id: true, name: true } },
        completedAt: true,
        successfulAttempts: true,
        totalAttempts: true,
      },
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
