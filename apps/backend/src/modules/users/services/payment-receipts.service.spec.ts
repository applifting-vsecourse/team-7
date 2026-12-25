import { Logger } from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mock, mockDeep } from "vitest-mock-extended";
import type { EmailService } from "@/core/email/interfaces/email-service.interface";
import type { PrismaService } from "@/core/prisma/prisma.service";
import type { Config } from "@/shared/config/config.service";
import { PaymentReceiptsService } from "./payment-receipts.service";

describe("payment receipts", () => {
  const prisma = mockDeep<PrismaService>();
  const email = mock<EmailService>();
  const service = new PaymentReceiptsService(
    prisma,
    email,
    mock<Config>({ frontendUrl: "https://trainloop.example" }),
  );
  const payment = {
    id: 123,
    userId: "owner",
    user: { email: "owner@example.test" },
    paidAt: new Date("2027-01-03T08:00Z"),
    attemptedAt: new Date("2027-01-01T08:00Z"),
    periodStart: new Date("2027-01-01T08:00Z"),
    periodEnd: new Date("2027-02-01T08:00Z"),
    sendReceiptAt: new Date("2027-01-03T08:00Z"),
    language: "cs",
    billingPeriod: "monthly",
    amountCzk: 69,
    cardLast4: "4242",
  } as const;

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.subscriptionPayment.findMany.mockResolvedValue([payment]);
    prisma.subscriptionPayment.updateMany.mockResolvedValue({ count: 1 });
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    [
      "cs",
      "Potvrzení platby za plán Plus",
      "Plus měsíčně",
      "69 Kč",
      "3. 1. 2027",
      "Zobrazit platby",
    ],
    [
      "en",
      "Plus plan payment confirmation",
      "Plus monthly",
      "CZK 69",
      "Jan 3, 2027",
      "View payments",
    ],
  ])(
    "renders a %s receipt for the settled period",
    async (language, subject, plan, amount, date, button) => {
      prisma.subscriptionPayment.findMany.mockResolvedValue([
        { ...payment, language },
      ]);
      await service.sendDue();
      expect(email.sendEmail).toHaveBeenCalledWith(
        payment.user.email,
        subject,
        expect.any(String),
      );
      const html = email.sendEmail.mock.calls[0]![2];
      expect(html).not.toMatch(
        /<(?:img|svg|picture)\b|background-image\s*:|data:image\//i,
      );
      expect(html).toContain("TrainLoop");
      for (const value of [
        plan,
        amount,
        date,
        button,
        "31",
        "TL-2027-000123",
        "4242",
        `https://trainloop.example/subscription?lng=${language}`,
      ])
        expect(html).toContain(value);
      expect(prisma.subscriptionPayment.updateMany).toHaveBeenLastCalledWith({
        where: { id: 123, sendReceiptAt: expect.any(Date) },
        data: { sendReceiptAt: null },
      });
    },
  );

  it("sends nothing if another worker has claimed the receipt", async () => {
    prisma.subscriptionPayment.updateMany.mockResolvedValue({ count: 0 });
    await service.sendDue();
    expect(email.sendEmail).not.toHaveBeenCalled();
  });

  it("keeps a failed send scheduled without charging again", async () => {
    vi.spyOn(Logger.prototype, "error").mockImplementation(() => {});
    email.sendEmail.mockRejectedValue(new Error("offline"));
    const before = Date.now();
    await service.sendDue();
    expect(prisma.subscriptionPayment.updateMany).toHaveBeenCalledTimes(1);
    const claim = prisma.subscriptionPayment.updateMany.mock.calls[0]![0];
    expect(claim.where).toEqual({
      id: 123,
      sendReceiptAt: payment.sendReceiptAt,
    });
    expect(Number(claim.data.sendReceiptAt)).toBeGreaterThan(before);
    expect(prisma.subscriptionPayment.upsert).not.toHaveBeenCalled();
  });
});
