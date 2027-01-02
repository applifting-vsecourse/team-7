import { expect, it } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import type { PrismaService } from "@/core/prisma/prisma.service";
import { SubscriptionRenewalsService } from "./subscription-renewals.service";

it("renews from the previous boundary once and rechecks eligibility under lock", async () => {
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
  expect(db.subscriptionPayment.upsert).toHaveBeenCalledTimes(1);
  expect(db.subscriptionPayment.upsert).toHaveBeenCalledWith(
    expect.objectContaining({
      create: expect.objectContaining({
        userId: "owner",
        periodStart: old.paidUntil,
        periodEnd: new Date("2026-04-01T12:00Z"),
        amountCzk: 69,
        language: "en",
        cardLast4: "5556",
        paidAt: expect.any(Date),
        sendReceiptAt: expect.any(Date),
      }),
    }),
  );
  expect(db.subscription.update).toHaveBeenCalledTimes(1);
  expect(db.analyticsEvent.createMany).toHaveBeenCalledTimes(1);
});
