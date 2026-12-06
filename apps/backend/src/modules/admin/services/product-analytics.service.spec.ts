import { BadRequestException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import { PrismaService } from "@/core/prisma/prisma.service";
import { ProductAnalyticsService } from "./product-analytics.service";

describe("product analytics service", () => {
  const prisma = mockDeep<PrismaService>();
  const service = new ProductAnalyticsService(prisma);
  const range = {
    from: "2026-11-02",
    to: "2026-11-15",
    timeZone: "Europe/Prague",
  };
  beforeEach(() => {
    vi.resetAllMocks();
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

  it("loads every event from the first Monday on, without an end", async () => {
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
    expect(prisma.analyticsEvent.findMany).toHaveBeenCalledWith({
      where: { occurredAt: { gte: new Date("2026-11-01T00:00:00Z") } },
      select: { type: true, actorHash: true, occurredAt: true },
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
