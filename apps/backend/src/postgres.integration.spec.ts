import { type ExecutionContext, type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { randomUUID } from "node:crypto";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { PrismaService } from "@/core/prisma/prisma.service";
import { DogsModule } from "@/modules/dogs/dogs.module";
import { SubscriptionService } from "@/modules/users/services/subscription.service";
import { analyticsActor } from "@/shared/analytics/analytics-events";
import { AuthenticatedUserGuard } from "@/shared/auth/guards/authenticated-user.guard";
import { FREE_GOAL_LIMIT } from "@/shared/subscription/subscription.constants";

// Auth configuration is validated on import, and the guard below supplies the session.
vi.mock("@/shared/auth/auth.module", () => ({
  AuthModule: class AuthModule {},
}));

describe.skipIf(!process.env.DATABASE_URL)(
  "PostgreSQL write guarantees",
  // Lock waits and Serializable retries can exceed Vitest's default 5 s.
  { timeout: 15_000 },
  () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let apiUrl: string;
    let userId: string;

    beforeAll(async () => {
      const module = await Test.createTestingModule({
        imports: [DogsModule],
      })
        .overrideGuard(AuthenticatedUserGuard)
        .useValue({
          canActivate(context: ExecutionContext) {
            context.switchToHttp().getRequest().session = {
              user: { id: userId },
            };
            return true;
          },
        })
        .compile();
      app = module.createNestApplication({ logger: ["error"] });
      prisma = app.get(PrismaService);
      app.setGlobalPrefix("api");
      await app.listen(0, "127.0.0.1");
      apiUrl = `${await app.getUrl()}/api`;
    });

    beforeEach(async () => {
      userId = randomUUID();
      const now = new Date();
      await prisma.user.create({
        data: {
          id: userId,
          name: "Postgres integration test",
          email: `${userId}@example.test`,
          emailVerified: true,
          createdAt: now,
          updatedAt: now,
        },
      });
    });

    afterEach(async () => {
      await prisma.$transaction([
        prisma.user.deleteMany({ where: { id: userId } }),
        prisma.revenueEvent.deleteMany({
          where: { actorHash: analyticsActor(userId) },
        }),
        prisma.analyticsEvent.deleteMany({
          where: { actorHash: analyticsActor(userId) },
        }),
      ]);
    });

    afterAll(() => app?.close());

    it("records one charge per period, including a late renewal, and keeps history on Free", async () => {
      // Keep test receipts out of the running development mail worker.
      await prisma.user.update({
        where: { id: userId },
        data: { emailVerified: false },
      });
      const service = new SubscriptionService(prisma);
      const results = await Promise.allSettled([
        service.update(userId, "pay", "monthly", { language: "en" }),
        service.update(userId, "pay", "monthly", { language: "en" }),
      ]);
      expect(
        results.filter((result) => result.status === "fulfilled"),
      ).toHaveLength(1);
      const [first] = await service.payments(userId);
      expect(first).toMatchObject({ amountCzk: 69, paid: true });
      await service.update(userId, "failPayment");
      const [attempt] = await service.payments(userId);
      expect(attempt).toMatchObject({ paid: false });
      const pending = await prisma.subscriptionPayment.findFirstOrThrow({
        where: { userId, paidAt: null },
      });
      const revenue = () =>
        prisma.revenueEvent.findMany({
          where: { actorHash: analyticsActor(userId) },
          orderBy: { paymentId: "asc" },
        });
      expect(await revenue()).toHaveLength(1);
      expect(pending.sendNoticeAt).toEqual(pending.periodStart);
      await service.update(userId, "pay", "monthly", {
        language: "en",
        method: "bank",
      });
      expect(
        await prisma.subscriptionPayment.findUniqueOrThrow({
          where: { id: pending.id },
        }),
      ).toMatchObject({
        paidAt: expect.any(Date),
        sendNoticeAt: null,
        method: "bank",
      });
      const history = await prisma.subscriptionPayment.findMany({
        where: { userId },
        orderBy: { id: "asc" },
      });
      expect(await revenue()).toEqual(
        history.map(({ id, amountCzk, billingPeriod, paidAt }) => ({
          paymentId: id,
          actorHash: analyticsActor(userId),
          amountCzk,
          billingPeriod,
          paidAt,
        })),
      );
      await service.update(userId, "cancel");
      await prisma.subscription.update({
        where: { userId },
        data: { paidUntil: new Date(0) },
      });
      expect((await service.get(userId)).status).toBe("free");
      expect(await service.payments(userId)).toEqual([
        { ...attempt, paid: true },
        first,
      ]);
      expect(
        await prisma.subscriptionPayment.count({
          where: { userId, language: "en", sendReceiptAt: { not: null } },
        }),
      ).toBe(2);
      expect(await service.payments("someone-else-" + userId)).toEqual([]);
    });

    async function post(path: string, body: object) {
      const response = await fetch(`${apiUrl}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
      const responseBody: unknown = await response.json();
      return { status: response.status, body: responseBody };
    }

    async function racePosts(path: string, first: object, second: object) {
      let responses = Promise.allSettled<Awaited<ReturnType<typeof post>>>([]);
      try {
        await prisma.$transaction(async (tx) => {
          const [{ pid }] = await tx.$queryRaw<{ pid: number }[]>`
          SELECT pg_backend_pid() AS pid FROM "user" WHERE id = ${userId} FOR UPDATE
        `;
          responses = Promise.allSettled([
            post(path, first),
            post(path, second),
          ]);

          // Wait for both transactions to reach the row lock before releasing it.
          // A waiter can be queued behind the other waiter, so follow the lock chain.
          // The locked row belongs to this test's fresh user, so other sessions cannot join the chain.
          await expect
            .poll(
              async () => {
                const [{ waiters }] = await prisma.$queryRaw<
                  { waiters: number }[]
                >`
            WITH RECURSIVE blocked(pid) AS (
              SELECT ${pid}::int
              UNION
              SELECT activity.pid
              FROM blocked
              JOIN pg_stat_activity AS activity
                ON blocked.pid = ANY(pg_blocking_pids(activity.pid))
              WHERE activity.datname = current_database()
            )
            SELECT count(*)::int - 1 AS waiters FROM blocked
          `;
                return waiters;
              },
              { timeout: 3_000 },
            )
            .toBe(2);
        });
      } finally {
        // Let the requests finish after the blocker commits or rolls back.
        await responses;
      }
      return (await responses).map((response) => {
        if (response.status === "rejected") throw response.reason;
        return response.value;
      });
    }

    it("creates only one dog when a Free account posts two concurrently", async () => {
      const responses = await racePosts(
        "/dogs",
        { name: "Bára" },
        { name: "Rex" },
      );
      expect(responses).toEqual(
        expect.arrayContaining([
          {
            status: 201,
            body: expect.objectContaining({ id: expect.any(String) }),
          },
          { status: 403, body: expect.objectContaining({ code: "dogLimit" }) },
        ]),
      );
      const dogs = await prisma.dog.findMany({
        where: { userId },
        select: { name: true },
      });
      expect(dogs).toEqual([
        { name: responses[0].status === 201 ? "Bára" : "Rex" },
      ]);
    });

    it("retries concurrent goal assignments and rejects the one over the Free limit", async () => {
      const dog = await prisma.dog.create({ data: { name: "Bára", userId } });
      const discipline = await prisma.discipline.create({
        data: { name: "Agility", userId, dogs: { create: { dogId: dog.id } } },
      });
      const existing = await prisma.goal.createManyAndReturn({
        data: Array.from({ length: FREE_GOAL_LIMIT - 1 }, (_, index) => ({
          disciplineId: discipline.id,
          name: `Existing goal ${index + 1}`,
        })),
      });
      await prisma.dogGoal.createMany({
        data: existing.map(({ id }) => ({ dogId: dog.id, goalId: id })),
      });
      const [first, second] = await prisma.goal.createManyAndReturn({
        data: ["First new goal", "Second new goal"].map((name) => ({
          disciplineId: discipline.id,
          name,
        })),
      });

      const responses = await racePosts(
        `/dogs/${dog.id}/disciplines/${discipline.id}/goals`,
        { goalId: first.id, exerciseIds: [] },
        { goalId: second.id, exerciseIds: [] },
      );
      const winner = responses[0].status === 201 ? first : second;
      expect(responses).toEqual(
        expect.arrayContaining([
          {
            status: 201,
            body: expect.objectContaining({ goalId: winner.id }),
          },
          { status: 403, body: expect.objectContaining({ code: "goalLimit" }) },
        ]),
      );
      const assigned = await prisma.dogGoal.findMany({
        where: { dogId: dog.id },
        select: { goalId: true, status: true },
      });
      expect(assigned).toHaveLength(FREE_GOAL_LIMIT);
      expect(assigned).toEqual(
        expect.arrayContaining(
          [...existing, winner].map(({ id }) => ({
            goalId: id,
            status: "in_progress",
          })),
        ),
      );
    });

    it("rejects an incomplete measurement at the database boundary", async () => {
      const dog = await prisma.dog.create({ data: { name: "Bára", userId } });
      const exercise = await prisma.exercise.create({
        data: {
          name: "Jump",
          goal: {
            create: {
              name: "Clear a hurdle",
              discipline: { create: { name: "Agility", userId } },
            },
          },
        },
      });
      const result = await prisma.scheduledExercise.create({
        data: {
          dogId: dog.id,
          exerciseId: exercise.id,
          startsAt: new Date("2026-01-01T10:00:00Z"),
          durationMinutes: 10,
          completedAt: new Date("2026-01-01T10:10:00Z"),
          rating: 4,
        },
      });

      await expect(prisma.$executeRaw`
      UPDATE "scheduled_exercise"
      SET "successfulAttempts" = 1
      WHERE id = ${result.id}
    `).rejects.toThrow(
        // SQLSTATE 23514 = check_violation; Prisma keeps the code and Postgres's message in the error text.
        /23514[\s\S]*scheduled_exercise_measurement_check/,
      );
      await expect(
        prisma.scheduledExercise.findUniqueOrThrow({
          where: { id: result.id },
        }),
      ).resolves.toMatchObject({ successfulAttempts: null });
    });

    it("keeps anonymous cancellation reasons when the account is deleted", async () => {
      const subscriptions = new SubscriptionService(prisma);
      const before = await prisma.subscriptionCancellation.findMany({
        select: { id: true },
      });
      // The rows carry no user, so the test finds its own by elimination.
      const added = { id: { notIn: before.map(({ id }) => id) } };
      try {
        await subscriptions.update(userId, "pay");
        await subscriptions.update(userId, "cancel", undefined, {
          reason: "missing_feature",
          detail: "Trainer sharing",
        });
        await subscriptions.update(userId, "resume");
        await subscriptions.update(userId, "cancel");
        await expect(
          prisma.subscriptionCancellationDetail.findMany({
            where: { userId },
            select: { text: true },
          }),
        ).resolves.toEqual([{ text: "Trainer sharing" }]);

        await prisma.user.delete({ where: { id: userId } });

        const kept = await prisma.subscriptionCancellation.findMany({
          where: added,
          orderBy: { cancelledAt: "asc" },
          include: { detail: true },
        });
        expect(kept).toEqual([
          {
            id: expect.any(String),
            reason: "missing_feature",
            cancelledAt: expect.any(Date),
            detail: null,
          },
          {
            id: expect.any(String),
            reason: null,
            cancelledAt: expect.any(Date),
            detail: null,
          },
        ]);
        // The reasons still add up to the cancellations the analytics count.
        await expect(
          prisma.analyticsEvent.count({
            where: {
              actorHash: analyticsActor(userId),
              type: "subscription_cancelled",
            },
          }),
        ).resolves.toBe(kept.length);
      } finally {
        await prisma.subscriptionCancellation.deleteMany({ where: added });
      }
    });
  },
);
