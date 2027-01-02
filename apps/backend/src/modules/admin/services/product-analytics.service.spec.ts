import { BadRequestException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import { PrismaService } from "@/core/prisma/prisma.service";
import { ProductAnalyticsService } from "./product-analytics.service";

describe("product analytics service", () => {
  const prisma = mockDeep<PrismaService>();
  const service = new ProductAnalyticsService(prisma);
  // groupBy's overloads hide the mock helpers from the deep mock's type.
  const groupBy = vi.mocked(
    prisma.analyticsEvent.groupBy as unknown as (
      ...args: unknown[]
    ) => Promise<unknown>,
  );
  const range = {
    from: "2026-11-02",
    to: "2026-11-15",
    timeZone: "Europe/Prague",
  };
  beforeEach(() => {
    vi.resetAllMocks();
    prisma.revenueEvent.findMany.mockResolvedValue([]);
    prisma.subscriptionCancellation.findMany.mockResolvedValue([]);
    prisma.sharedPageEvent.findMany.mockResolvedValue([]);
    prisma.analyticsEvent.findMany.mockResolvedValue([]);
  });

  it.each([
    { from: "2026-11-15", to: "2026-11-02" },
    { from: "2025-11-01", to: "2026-11-02" },
    { from: "2026-13-01", to: "2026-13-02" },
    { from: "2026-02-30", to: "2026-03-05" },
    { from: "2026-02-01", to: "2026-02-31" },
  ])("rejects an invalid period %o", async (period) => {
    await expect(
      service.metrics({ ...range, ...period }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.analyticsEvent.findMany).not.toHaveBeenCalled();
  });

  const select = { type: true, actorHash: true, occurredAt: true };

  it("loads events up to the end of the week after the period", async () => {
    const result = await service.metrics(
      range,
      new Date("2026-12-04T12:00:00Z"),
    );
    expect(result).toMatchObject({
      from: range.from,
      to: range.to,
      activeUsers: 0,
      actingUsers: 0,
    });
    const bounds = {
      gte: new Date("2026-11-01T23:00Z"),
      lt: new Date("2026-11-15T23:00Z"),
    };
    expect(prisma.revenueEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { paidAt: bounds } }),
    );
    expect(prisma.subscriptionCancellation.findMany).toHaveBeenCalledWith({
      where: { cancelledAt: bounds },
      select: { reason: true },
    });
    expect(prisma.sharedPageEvent.findMany).toHaveBeenCalledWith({
      where: { occurredAt: bounds },
      select: { type: true },
    });
    // From Monday 2 Nov to Sunday 22 Nov, with a day of time zone padding.
    expect(prisma.analyticsEvent.findMany).toHaveBeenCalledWith({
      where: {
        occurredAt: {
          gte: new Date("2026-11-01T00:00:00Z"),
          lt: new Date("2026-11-24T00:00:00Z"),
        },
      },
      select,
    });
    // No trial and no registration in the period: nothing later to read.
    expect(prisma.analyticsEvent.findMany).toHaveBeenCalledTimes(1);
    expect(groupBy).not.toHaveBeenCalled();
  });

  it("reads later payments and funnel steps only for the period's trials and registrations", async () => {
    const at = (iso: string) => new Date(iso);
    prisma.analyticsEvent.findMany.mockResolvedValueOnce([
      {
        type: "trial_started",
        actorHash: "a",
        occurredAt: at("2026-11-03T10:00:00Z"),
      },
      {
        type: "user_registered",
        actorHash: "b",
        occurredAt: at("2026-11-04T10:00:00Z"),
      },
      // After the period: neither starts a trial nor registers in it.
      {
        type: "trial_started",
        actorHash: "c",
        occurredAt: at("2026-11-17T10:00:00Z"),
      },
    ] as never);
    // The database answers one row per actor and type, with the latest time.
    groupBy
      .mockResolvedValueOnce([
        {
          type: "subscription_paid",
          actorHash: "a",
          _max: { occurredAt: at("2027-01-10T10:00:00Z") },
        },
      ] as never)
      .mockResolvedValueOnce([
        {
          type: "dog_created",
          actorHash: "b",
          _max: { occurredAt: at("2027-02-01T10:00:00Z") },
        },
      ] as never);

    const result = await service.metrics(range, at("2027-03-01T12:00:00Z"));

    expect(result).toMatchObject({
      trials: 1,
      convertedTrials: 1,
      funnel: { registered: 1, addedDog: 1 },
    });
    const since = { gte: new Date("2026-11-24T00:00:00Z") };
    expect(groupBy).toHaveBeenCalledWith({
      by: ["actorHash", "type"],
      where: {
        occurredAt: since,
        type: { in: ["subscription_paid"] },
        actorHash: { in: ["a"] },
      },
      _max: { occurredAt: true },
    });
    expect(groupBy).toHaveBeenCalledWith({
      by: ["actorHash", "type"],
      where: {
        occurredAt: since,
        type: { in: ["dog_created", "exercise_scheduled", "result_saved"] },
        actorHash: { in: ["b"] },
      },
      _max: { occurredAt: true },
    });
  });

  it("lists event types and times in the period without any actor", async () => {
    prisma.analyticsEvent.findMany.mockResolvedValue([
      // Monday 16 Nov in Prague: outside the period.
      { type: "dog_created", occurredAt: new Date("2026-11-15T23:30:00Z") },
      { type: "result_saved", occurredAt: new Date("2026-11-10T10:00:00Z") },
      { type: "result_saved", occurredAt: new Date("2026-11-03T10:00:00Z") },
    ] as never);
    await expect(service.events(range)).resolves.toEqual({
      total: 2,
      counts: { result_saved: 2 },
      events: [
        { type: "result_saved", occurredAt: "2026-11-10T10:00:00.000Z" },
        { type: "result_saved", occurredAt: "2026-11-03T10:00:00.000Z" },
      ],
    });
    expect(prisma.analyticsEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ select: { type: true, occurredAt: true } }),
    );
  });
});
