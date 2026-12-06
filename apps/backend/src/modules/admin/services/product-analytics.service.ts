import { BadRequestException, Injectable } from "@nestjs/common";
import { PrismaService } from "@/core/prisma/prisma.service";
import type { AnalyticsEventType } from "@/generated/prisma/client";
import { featureUsage } from "@/modules/admin/domain/feature-usage";
import {
  productAnalytics,
  weekStartOf,
} from "@/modules/admin/domain/product-analytics";
import { dayMs, localDayOf, shiftDay } from "@/shared/domain/local-calendar";

export type AnalyticsRange = { from: string; to: string; timeZone: string };

/** Longest period one request may cover. */
export const MAX_PERIOD_DAYS = 366;
/** Most recent events the event browser lists. */
export const EVENT_LIST_LIMIT = 20;

// Padding for time zones: a local day spans at most UTC-12 to UTC+14.
const utc = (day: string, offsetDays = 0) =>
  new Date(Date.parse(shiftDay(day, offsetDays)));

// Date.parse rolls a day that doesn't exist over ("2026-02-30" is 2 March),
// so a real day is one that formats back to itself.
const isCalendarDay = (day: string) => {
  const time = Date.parse(day);
  return (
    !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === day
  );
};

@Injectable()
export class ProductAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async metrics(range: AnalyticsRange, now = new Date()) {
    this.validate(range);
    const { from, to, timeZone } = range;
    // Everything from the first Monday on, with no end: retention needs the
    // week after the period, a trial converts whenever it is paid, and a new
    // user's funnel steps may come after the period.
    const events = await this.prisma.analyticsEvent.findMany({
      where: {
        occurredAt: {
          gte: new Date(utc(weekStartOf(from)).getTime() - dayMs),
        },
      },
      select: { type: true, actorHash: true, occurredAt: true },
    });
    const dayOf = localDayOf(timeZone);
    const period = { from, to, today: dayOf(now), dayOf };
    return {
      from,
      to,
      ...productAnalytics(events, period),
      ...featureUsage(events, period),
    };
  }

  /** Event types and times in the period, without any actor. */
  async events(range: AnalyticsRange) {
    this.validate(range);
    const { from, to, timeZone } = range;
    const dayOf = localDayOf(timeZone);
    const rows = await this.prisma.analyticsEvent.findMany({
      where: {
        occurredAt: {
          gte: new Date(utc(from).getTime() - dayMs),
          lt: new Date(utc(to, 1).getTime() + dayMs),
        },
      },
      select: { type: true, occurredAt: true },
      orderBy: { occurredAt: "desc" },
    });
    const inPeriod = rows.filter((row) => {
      const day = dayOf(row.occurredAt);
      return day >= from && day <= to;
    });
    const counts: Partial<Record<AnalyticsEventType, number>> = {};
    for (const row of inPeriod) counts[row.type] = (counts[row.type] ?? 0) + 1;
    return {
      total: inPeriod.length,
      counts,
      events: inPeriod.slice(0, EVENT_LIST_LIMIT).map((row) => ({
        type: row.type,
        occurredAt: row.occurredAt.toISOString(),
      })),
    };
  }

  private validate({ from, to }: AnalyticsRange) {
    const start = Date.parse(from);
    const end = Date.parse(to);
    if (!isCalendarDay(from) || !isCalendarDay(to) || start > end)
      throw new BadRequestException("Choose a valid period");
    if ((end - start) / dayMs + 1 > MAX_PERIOD_DAYS)
      throw new BadRequestException(
        `The period can be at most ${MAX_PERIOD_DAYS} days`,
      );
  }
}
