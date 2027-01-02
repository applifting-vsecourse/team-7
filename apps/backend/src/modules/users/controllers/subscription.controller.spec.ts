import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { PrismaService } from "@/core/prisma/prisma.service";
import { SubscriptionService } from "@/modules/users/services/subscription.service";
import { getSessionFromRequest } from "@/shared/auth/utils/get-session-from-request";
import { SubscriptionController } from "./subscription.controller";

vi.mock("@/shared/auth/providers/better-auth.provider", async () => {
  const { Inject } = await import("@nestjs/common");
  return { InjectBetterAuth: Inject("BetterAuth") };
});
vi.mock("@/shared/auth/utils/get-session-from-request", () => ({
  getSessionFromRequest: vi.fn(),
}));

describe("mock subscriptions API", () => {
  let app: INestApplication;
  let url: string;
  let record: Record<string, unknown> | null;
  const prisma = {
    revenueEvent: { create: vi.fn() },
    subscriptionPayment: { upsert: vi.fn(), findMany: vi.fn() },
    subscription: { findUnique: vi.fn(), upsert: vi.fn() },
    dog: { count: vi.fn(), findMany: vi.fn(), findFirst: vi.fn() },
    dogGoal: { count: vi.fn(), updateMany: vi.fn() },
    analyticsEvent: { createMany: vi.fn() },
    subscriptionCancellation: { create: vi.fn() },
    $queryRaw: async () => [],
    $transaction: async (run: (tx: unknown) => unknown): Promise<unknown> =>
      run(prisma),
  };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [SubscriptionController],
      providers: [
        SubscriptionService,
        { provide: PrismaService, useValue: prisma },
        { provide: "BetterAuth", useValue: {} },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.listen(0, "127.0.0.1");
    url = `${await app.getUrl()}/users/me/subscription`;
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(() => {
    vi.resetAllMocks();
    record = null;
    prisma.subscriptionPayment.upsert.mockResolvedValue({ id: 42 });
    prisma.dog.findMany.mockResolvedValue([{ id: "dog" }]);
    vi.mocked(getSessionFromRequest).mockResolvedValue({
      user: { id: "owner", emailVerified: true, role: "user" },
    } as NonNullable<Awaited<ReturnType<typeof getSessionFromRequest>>>);
    prisma.subscription.findUnique.mockImplementation(async () => record);
    prisma.subscription.upsert.mockImplementation(
      async ({ create, update }) => {
        record = record
          ? { ...record, ...update }
          : {
              trialEndsAt: null,
              paidUntil: null,
              retryAt: null,
              cancelled: false,
              paymentFailed: false,
              cardLast4: "4242",
              ...create,
            };
        return record;
      },
    );
    prisma.dog.count.mockResolvedValue(1);
    prisma.dogGoal.count.mockResolvedValue(2);
  });
  const post = (body: unknown, language = "cs") =>
    fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept-Language": language,
      },
      body: JSON.stringify(body),
    });
  const act = async (action: string) => (await post({ action })).json();

  it("pauses every goal in progress when Free is over the goal limit", async () => {
    let inProgress = 5;
    prisma.dogGoal.count.mockImplementation(async () => inProgress);
    prisma.dogGoal.updateMany.mockImplementation(async () => {
      const count = inProgress;
      inProgress = 0;
      return { count };
    });

    const read = async () => (await fetch(url)).json();
    expect(await read()).toMatchObject({ goals: 0, pausedGoals: 5 });
    expect(prisma.dogGoal.updateMany).toHaveBeenCalledWith({
      where: { dogId: "dog", status: "in_progress" },
      data: { status: "paused" },
    });
    // Resumed up to the limit, nothing is paused again.
    inProgress = 2;
    expect(await read()).toMatchObject({ pausedGoals: 0 });
    expect(prisma.dogGoal.updateMany).toHaveBeenCalledTimes(1);
  });

  it("keeps goals in progress with Plus, however many", async () => {
    record = {
      trialEndsAt: null,
      paidUntil: new Date(Date.now() + 86400_000),
      retryAt: null,
      cancelled: false,
      paymentFailed: false,
      cardLast4: "4242",
    };
    prisma.dogGoal.count.mockResolvedValue(9);

    expect(await (await fetch(url)).json()).toMatchObject({
      goals: 9,
      goalLimit: null,
      pausedGoals: 0,
    });
    expect(prisma.dogGoal.updateMany).not.toHaveBeenCalled();
  });

  it("persists the trial, mock payment, cancellation and resumption for the session owner", async () => {
    expect(await (await fetch(url)).json()).toMatchObject({
      status: "free",
      freeDogLimit: 1,
      dogLimit: 1,
      plusDogLimit: 5,
      dogs: 1,
      goals: 2,
      goalLimit: 2,
      trialUsed: false,
    });
    const trial = await act("trial");
    expect(trial.status).toBe("trial");
    expect(new Date(trial.trialEndsAt).getTime() - Date.now()).toBeGreaterThan(
      13 * 86400_000,
    );
    expect((await post({ action: "trial" })).status).toBe(400);
    const paid = await act("pay");
    expect(paid.status).toBe("active");
    expect(new Date(paid.paidUntil).getTime() - Date.now()).toBeGreaterThan(
      364 * 86400_000,
    );
    expect((await post({ action: "pay" })).status).toBe(400);
    expect(await act("cancel")).toMatchObject({
      status: "cancelled",
      paidUntil: paid.paidUntil,
    });
    expect(await act("resume")).toMatchObject({
      status: "active",
      paidUntil: paid.paidUntil,
    });
    expect(await (await fetch(url)).json()).toMatchObject({ status: "active" });
    // Only successful actions count, in order; rejected ones record nothing.
    expect(
      prisma.analyticsEvent.createMany.mock.calls.map(
        ([{ data }]) => data[0].type,
      ),
    ).toEqual([
      "trial_started",
      "subscription_paid",
      "subscription_cancelled",
      "subscription_resumed",
    ]);
    expect(prisma.subscription.upsert).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { userId: "owner" } }),
    );
    expect(prisma.dogGoal.count).toHaveBeenCalledWith({
      where: {
        dog: { userId: "owner", archivedAt: null },
        status: "in_progress",
      },
    });
  });

  it("records the selected monthly price and queues one receipt for the session owner", async () => {
    const trial = await act("trial");
    expect(prisma.subscriptionPayment.upsert).not.toHaveBeenCalled();
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept-Language": "en" },
      body: JSON.stringify({
        action: "pay",
        billingPeriod: "monthly",
        method: "apple",
      }),
    });
    expect(response.status).toBe(201);
    await act("pay");
    await act("cancel");
    await act("resume");
    await act("changeCard");
    expect(prisma.subscriptionPayment.upsert).toHaveBeenCalledTimes(1);
    expect(
      prisma.subscriptionPayment.upsert.mock.calls[0]![0].create,
    ).toMatchObject({
      userId: "owner",
      amountCzk: 69,
      billingPeriod: "monthly",
      method: "apple",
      periodStart: new Date(trial.trialEndsAt),
      language: "en",
      cardLast4: "4242",
      paidAt: expect.any(Date),
      sendReceiptAt: expect.any(Date),
    });
  });

  it("returns only public payment fields for the signed-in user, even on Free", async () => {
    prisma.subscriptionPayment.findMany.mockResolvedValue([
      {
        id: 4,
        amountCzk: 490,
        billingPeriod: "yearly",
        attemptedAt: new Date("2026-01-01"),
        paidAt: new Date("2026-01-03"),
        periodStart: new Date("2026-01-01"),
        periodEnd: new Date("2027-01-01"),
      },
    ]);
    expect(await (await fetch(url + "/payments?userId=other")).json()).toEqual([
      {
        id: 4,
        amountCzk: 490,
        billingPeriod: "yearly",
        paid: true,
        date: "2026-01-03",
        from: "2026-01-01",
        through: "2026-12-31",
      },
    ]);
    expect(prisma.subscriptionPayment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "owner" },
        orderBy: [{ attemptedAt: "desc" }, { id: "desc" }],
      }),
    );
    vi.mocked(getSessionFromRequest).mockResolvedValue(null);
    expect((await fetch(url + "/payments")).status).toBe(401);
  });

  it("rejects a failed payment without a paid period, so it can't become free Plus", async () => {
    expect((await post({ action: "failPayment" })).status).toBe(400);
    expect((await post({ action: "changeCard" })).status).toBe(400);
    expect(await (await fetch(url)).json()).toMatchObject({
      status: "free",
      isPlus: false,
    });
    await act("trial");
    expect((await post({ action: "failPayment" })).status).toBe(400);
    expect(record).toMatchObject({ paymentFailed: false, paidUntil: null });
  });

  it("keeps the rest of a running trial when paying during it", async () => {
    const trial = await act("trial");
    const paid = await act("pay");
    const expected = new Date(trial.trialEndsAt);
    expected.setUTCFullYear(expected.getUTCFullYear() + 1);
    expect(paid).toMatchObject({
      status: "active",
      paidUntil: expected.toISOString(),
    });
  });

  it("clamps a yearly period that starts on 29 February to 28 February", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2028-02-29T12:00:00.000Z"));
    try {
      expect((await act("pay")).paidUntil).toBe("2029-02-28T12:00:00.000Z");
    } finally {
      vi.useRealTimers();
    }
  });

  it("simulates a declined renewal and recovers with a different test card", async () => {
    await act("pay");
    const failed = await act("failPayment");
    expect(failed.status).toBe("pastDue");
    expect(new Date(failed.retryAt).getTime()).toBeGreaterThan(Date.now());
    expect(await act("changeCard")).toMatchObject({
      status: "active",
      cardLast4: "5556",
      retryAt: null,
    });
  });

  it("preserves the paid period when replacing a card, including after a simulated failure", async () => {
    const paid = await act("pay");
    expect(await act("changeCard")).toMatchObject({
      status: "active",
      paidUntil: paid.paidUntil,
    });
    await act("failPayment");
    expect(await act("changeCard")).toMatchObject({
      status: "active",
      paidUntil: paid.paidUntil,
    });
  });

  it("settles the overdue period on the new card without pausing goals", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-01-01T08:00Z"));
      await act("pay");
      const renewal = new Date("2027-01-01T08:00Z");
      vi.setSystemTime(renewal);
      expect(await act("failPayment")).toMatchObject({
        graceEndsAt: "2027-01-08T08:00:00.000Z",
      });
      prisma.dogGoal.count.mockResolvedValue(5);
      const now = new Date("2027-01-03T08:00Z");
      vi.setSystemTime(now);
      const response = await post({ action: "changeCard" }, "en");
      expect(await response.json()).toMatchObject({
        status: "active",
        paidUntil: "2028-01-01T08:00:00.000Z",
        graceEndsAt: null,
        pausedGoals: 0,
        goals: 5,
      });
      expect(prisma.dogGoal.updateMany).not.toHaveBeenCalled();
      expect(record).toMatchObject({ renewalLanguage: "en" });
      expect(
        prisma.subscriptionPayment.upsert.mock.lastCall?.[0].update,
      ).toMatchObject({
        periodStart: renewal,
        cardLast4: "5556",
        paidAt: now,
        sendReceiptAt: now,
        sendNoticeAt: null,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("starts grace at renewal and settles the same period during grace", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-01-01T08:00Z"));
      await act("pay");
      const renewal = new Date("2027-01-01T08:00Z");
      const failed = await act("failPayment");
      expect(failed.retryAt).toBe("2027-01-04T08:00:00.000Z");
      expect(
        prisma.subscriptionPayment.upsert.mock.lastCall?.[0].create,
      ).toMatchObject({ periodStart: renewal, sendNoticeAt: renewal });
      vi.setSystemTime(new Date("2027-01-08T08:00Z"));
      expect(await (await fetch(url)).json()).toMatchObject({
        status: "free",
        isPlus: false,
      });
      vi.setSystemTime(new Date("2027-01-06T08:00Z"));
      expect(await (await fetch(url)).json()).toMatchObject({
        status: "pastDue",
        isPlus: true,
      });
      expect(await act("pay")).toMatchObject({
        status: "active",
        paidUntil: "2028-01-01T08:00:00.000Z",
      });
      expect(
        prisma.subscriptionPayment.upsert.mock.lastCall?.[0].update,
      ).toMatchObject({
        periodStart: renewal,
        sendNoticeAt: null,
        paidAt: expect.any(Date),
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("turns a failed renewal into Free once the paid period ends", async () => {
    record = {
      trialEndsAt: null,
      paidUntil: new Date(Date.now() - 1000),
      paymentFailed: true,
      cancelled: false,
      retryAt: new Date(Date.now() - 1000),
      cardLast4: "4242",
    };
    expect(await (await fetch(url)).json()).toMatchObject({
      status: "free",
      isPlus: false,
    });
    expect((await post({ action: "changeCard" })).status).toBe(400);
    expect(await act("trial")).toMatchObject({ status: "trial" });
  });

  it("expires trials and cancelled paid periods without deleting data or allowing a second trial", async () => {
    record = { trialEndsAt: new Date(Date.now() - 1000), paidUntil: null };
    expect(await (await fetch(url)).json()).toMatchObject({
      status: "free",
      trialUsed: true,
    });
    expect((await post({ action: "trial" })).status).toBe(400);
    record = {
      ...record,
      paidUntil: new Date(Date.now() - 1000),
      cancelled: true,
    };
    expect(await (await fetch(url)).json()).toMatchObject({ status: "free" });
  });

  it("lists choices and pauses only the selected dog's goals in the same write", async () => {
    const choices = [
      {
        id: "a",
        name: "Rex",
        breed: null,
        avatarVersion: null,
        _count: { goals: 4 },
      },
      {
        id: "b",
        name: "Bára",
        breed: null,
        avatarVersion: null,
        _count: { goals: 3 },
      },
    ];
    prisma.dog.findMany.mockResolvedValue(choices);
    prisma.dog.findFirst.mockResolvedValue({ id: "a" });
    prisma.dogGoal.count.mockResolvedValue(4);
    prisma.dogGoal.updateMany.mockImplementation(async () => {
      prisma.dogGoal.count.mockResolvedValue(0);
      return { count: 4 };
    });
    const listed = await fetch(`${url}/dog-choices`);
    expect(listed.status).toBe(200);
    expect(await listed.json()).toEqual(
      choices.map(({ _count, ...dog }) => ({
        ...dog,
        unfinishedGoals: _count.goals,
      })),
    );
    const chosen = await fetch(`${url}/active-dog`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dogId: "a" }),
    });
    expect(chosen.status).toBe(201);
    expect(await chosen.json()).toMatchObject({
      activeDogId: "a",
      goals: 0,
      pausedGoals: 4,
    });
    expect(prisma.dogGoal.updateMany).toHaveBeenCalledExactlyOnceWith({
      where: { dogId: "a", status: "in_progress" },
      data: { status: "paused" },
    });
  });

  it("persists the expiry dog choice and rejects changing it or choosing someone else's dog", async () => {
    prisma.dog.findMany.mockResolvedValue([{ id: "a" }, { id: "b" }]);
    prisma.dog.findFirst.mockImplementation(async ({ where }) =>
      where.id === "a" ? { id: "a" } : null,
    );
    const choose = (dogId: string) =>
      fetch(`${url}/active-dog`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dogId }),
      });
    expect(await (await fetch(url)).json()).toMatchObject({
      needsDogChoice: true,
    });
    expect((await choose("someone-elses-dog")).status).toBe(404);
    const chosen = await choose("a");
    expect(chosen.status).toBe(201);
    expect(await chosen.json()).toMatchObject({
      needsDogChoice: false,
      activeDogId: "a",
    });
    expect((await choose("b")).status).toBe(403);
    await act("trial");
    expect(record).toMatchObject({ activeDogId: null });
    expect((await choose("a")).status).toBe(403);
  });

  describe("cancellation reason", () => {
    const subscribe = async () => {
      await act("trial");
      await act("pay");
    };
    const recorded = () =>
      prisma.subscriptionCancellation.create.mock.calls.map(
        ([{ data }]) => data,
      );

    it("records the reason and the detail with the cancellation", async () => {
      await subscribe();
      const res = await post({
        action: "cancel",
        cancelReason: "missing_feature",
        cancelDetail: "  Sharing the plan with my trainer  ",
      });

      expect(res.status).toBe(201);
      expect((await res.json()).status).toBe("cancelled");
      expect(recorded()).toEqual([
        {
          reason: "missing_feature",
          detail: {
            create: {
              userId: "owner",
              text: "Sharing the plan with my trainer",
            },
          },
        },
      ]);
    });

    it("cancels without a reason and still records the cancellation", async () => {
      await subscribe();

      expect((await act("cancel")).status).toBe("cancelled");
      expect(recorded()).toEqual([{ reason: null }]);
    });

    it("drops a blank detail instead of storing an empty string", async () => {
      await subscribe();
      await post({
        action: "cancel",
        cancelReason: "other",
        cancelDetail: " ",
      });

      expect(recorded()).toEqual([{ reason: "other" }]);
    });

    it.each([
      [{ cancelReason: "too_expensive", cancelDetail: "Costs too much" }],
      [{ cancelDetail: "No reason picked" }],
      [{ cancelReason: "bored" }],
      [{ cancelReason: "other", cancelDetail: "x".repeat(301) }],
    ])(
      "rejects an invalid reason or detail %o and keeps Plus",
      async (extra) => {
        await subscribe();

        expect((await post({ action: "cancel", ...extra })).status).toBe(400);
        expect(record).toMatchObject({ cancelled: false });
        expect(prisma.subscriptionCancellation.create).not.toHaveBeenCalled();
      },
    );

    it("rejects a reason with any action other than cancel", async () => {
      expect(
        (await post({ action: "trial", cancelReason: "too_expensive" })).status,
      ).toBe(400);
      expect(record).toBeNull();
    });
  });

  it("rejects invalid actions, another user's ID, and unauthenticated requests", async () => {
    expect((await post({ action: "cancel" })).status).toBe(400);
    expect((await post({ action: "resume" })).status).toBe(400);
    expect((await post({ action: "unknown" })).status).toBe(400);
    expect((await post({ action: "pay", userId: "someone-else" })).status).toBe(
      400,
    );
    vi.mocked(getSessionFromRequest).mockResolvedValue(null);
    expect((await fetch(url)).status).toBe(401);
    expect((await post({ action: "pay" })).status).toBe(401);
  });
});
