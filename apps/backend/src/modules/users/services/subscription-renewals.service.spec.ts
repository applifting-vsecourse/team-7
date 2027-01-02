import { expect, it } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import type { PrismaService } from "@/core/prisma/prisma.service";
import { analyticsActor } from "@/shared/analytics/analytics-events";
import { SubscriptionRenewalsService } from "./subscription-renewals.service";

it.each(["apple", "google", "bank", "card", null] as const)(
  "renews once under lock using the last paid method (%s)",
  async (method) => {
    const db = mockDeep<PrismaService>();
    db.$transaction.mockImplementation(
      (run) => (run as (tx: typeof db) => Promise<unknown>)(db) as never,
    );
    const old = { userId: "owner", paidUntil: new Date("2026-03-01T12:00Z") };
    db.subscription.findMany.mockResolvedValue([old] as never);
    db.subscription.findFirst
      .mockResolvedValueOnce({
        billingPeriod: "monthly",
        cardLast4: "5556",
        renewalLanguage: "en",
      } as never)
      .mockResolvedValue(null);
    db.subscriptionPayment.findFirst.mockResolvedValue(
      method ? ({ method } as never) : null,
    );
    db.subscriptionPayment.upsert.mockResolvedValue({ id: 42 } as never);
    const service = new SubscriptionRenewalsService(db);
    await service.renewDue();
    await service.renewDue();
    expect(db.subscription.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          ...old,
          cancelled: false,
          paymentFailed: false,
          renewalLanguage: { not: null },
        },
      }),
    );
    expect(db.subscriptionPayment.findFirst).toHaveBeenCalledWith({
      where: { userId: old.userId, paidAt: { not: null } },
      orderBy: [{ paidAt: "desc" }, { id: "desc" }],
      select: { method: true },
    });
    expect(db.subscriptionPayment.upsert).toHaveBeenCalledTimes(1);
    expect(db.subscriptionPayment.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          userId: "owner",
          periodStart: old.paidUntil,
          periodEnd: new Date("2026-04-01T12:00Z"),
          amountCzk: 69,
          method: method ?? "card",
          language: "en",
          cardLast4: "5556",
          paidAt: expect.any(Date),
          sendReceiptAt: expect.any(Date),
        }),
      }),
    );
    expect(db.revenueEvent.create).toHaveBeenCalledExactlyOnceWith({
      data: {
        paymentId: 42,
        paidAt: expect.any(Date),
        actorHash: analyticsActor(old.userId),
        amountCzk: 69,
        billingPeriod: "monthly",
      },
    });
    expect(db.subscription.update).toHaveBeenCalledTimes(1);
    expect(db.analyticsEvent.createMany).toHaveBeenCalledTimes(1);
  },
);
