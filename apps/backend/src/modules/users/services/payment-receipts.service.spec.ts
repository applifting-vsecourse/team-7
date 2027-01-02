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
    sendNoticeAt: null,
    sendReceiptAt: new Date("2027-01-03T08:00Z"),
    language: "cs",
    billingPeriod: "monthly",
    amountCzk: 69,
    method: "card",
    cardLast4: "4242",
  } as const;

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.subscriptionPayment.findMany.mockResolvedValue([payment]);
    prisma.subscriptionPayment.updateMany.mockResolvedValue({ count: 1 });
  });
  afterEach(() => {
    vi.useRealTimers();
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

  it.each([
    ["bank", "Bankovní převod"],
    ["apple", "Apple Pay"],
    ["google", "Google Pay"],
  ] as const)(
    "identifies a %s payment without card details",
    async (method, label) => {
      prisma.subscriptionPayment.findMany.mockResolvedValue([
        { ...payment, method },
      ]);
      await service.sendDue();
      const html = email.sendEmail.mock.calls[0]![2];
      expect(html).toContain(label);
      expect(html).not.toContain("Visa");
    },
  );

  function unpaid(day: number, language = "cs") {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(Date.UTC(2027, 0, day, 8)));
    const attempt = {
      ...payment,
      language,
      paidAt: null,
      sendReceiptAt: null,
      sendNoticeAt: new Date(),
    };
    prisma.subscriptionPayment.findMany.mockResolvedValue([attempt]);
    prisma.subscriptionPayment.findFirst.mockResolvedValue({
      ...attempt,
      user: {
        ...payment.user,
        _count: { dogs: 4 },
        subscription: {
          paymentFailed: true,
          paidUntil: payment.periodStart,
          graceEndsAt: new Date("2027-01-08T08:00Z"),
        },
      },
    } as typeof attempt);
  }

  it.each([
    [1, "Platba za plán Plus neprošla", "zaplaťte předplatné do 8. 1. 2027", 6],
    [
      6,
      "Plán Plus vám za 2 dny skončí",
      "předplatné Plus za leden pořád není zaplacené",
      8,
    ],
    [8, "Plán Plus skončil", "Obnovit Plus", null],
  ] as const)(
    "sends the relevant notice on January %i",
    async (day, subject, content, next) => {
      unpaid(day);
      await service.sendDue();
      expect(email.sendEmail).toHaveBeenCalledWith(
        payment.user.email,
        subject,
        expect.stringContaining(content),
      );
      const html = email.sendEmail.mock.calls[0]![2];
      expect(html).toContain("8. 1. 2027");
      expect(html).not.toContain("zkusíme znovu");
      expect(html).toContain("https://trainloop.example/subscription?lng=cs");
      expect(html).not.toContain("TL-2027");
      if (next) {
        expect(html).toContain("Zaplatit");
        expect(html).toContain("1. 1. – 31. 1. 2027");
      } else {
        expect(html).toContain("1 z 1");
        expect(html).toContain("Uzamčení psi");
        expect(html).toContain(">3<");
        expect(html).not.toContain("4242");
      }
      expect(prisma.subscriptionPayment.updateMany).toHaveBeenLastCalledWith({
        where: { id: 123, paidAt: null, sendNoticeAt: expect.any(Date) },
        data: {
          sendNoticeAt: next ? new Date(Date.UTC(2027, 0, next, 8)) : null,
        },
      });
    },
  );

  it.each([
    [1, "Your Plus payment failed", "To keep Plus, pay by Jan 8, 2027"],
    [6, "Your Plus plan ends in 2 days", "Your Plus subscription for January"],
    [8, "Your Plus plan has ended", "Renew Plus"],
  ] as const)(
    "uses the saved English locale on January %i",
    async (day, subject, content) => {
      unpaid(day, "en");
      await service.sendDue();
      expect(email.sendEmail).toHaveBeenCalledWith(
        payment.user.email,
        subject,
        expect.stringContaining(content),
      );
      expect(email.sendEmail.mock.calls[0]![2]).not.toContain("try again on");
      expect(email.sendEmail.mock.calls[0]![2]).toContain(
        "https://trainloop.example/subscription?lng=en",
      );
    },
  );

  it("does not remind a payment settled after the batch was read", async () => {
    unpaid(6);
    prisma.subscriptionPayment.findFirst.mockResolvedValue(null);
    await service.sendDue();
    expect(prisma.subscriptionPayment.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          paidAt: null,
          user: expect.objectContaining({
            subscription: expect.objectContaining({
              paymentFailed: true,
              paidUntil: payment.periodStart,
            }),
          }),
        }),
      }),
    );
    expect(email.sendEmail).not.toHaveBeenCalled();
  });

  it("skips a missed reminder instead of announcing two days left on day six", async () => {
    unpaid(7);
    await service.sendDue();
    expect(email.sendEmail).not.toHaveBeenCalled();
    expect(prisma.subscriptionPayment.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: { sendNoticeAt: new Date("2027-01-08T08:00Z") },
      }),
    );
  });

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
