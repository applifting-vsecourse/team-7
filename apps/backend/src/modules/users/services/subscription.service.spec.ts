import { expect, it, vi } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import type { PrismaService } from "@/core/prisma/prisma.service";
import type { Dog, Subscription } from "@/generated/prisma/client";
import { SubscriptionService } from "./subscription.service";

it("reads lapsed Plus quota within the Free goal limit without opening a write transaction", async () => {
  const prisma = mockDeep<PrismaService>();
  prisma.subscription.findUnique.mockResolvedValue({
    trialEndsAt: new Date(Date.now() - 60_000),
  } as Subscription);
  prisma.dog.findMany.mockResolvedValue([{ id: "dog" } as Dog]);
  prisma.dog.count.mockResolvedValue(1);
  prisma.dogGoal.count.mockResolvedValue(2);
  const service = new SubscriptionService(prisma);

  await expect(service.current("owner")).resolves.toMatchObject({
    status: "free",
    activeDogId: "dog",
    goals: 2,
    goalLimit: 2,
    pausedGoals: 0,
  });
  expect(vi.mocked(prisma.$transaction)).not.toHaveBeenCalled();
  expect(prisma.dogGoal.updateMany).not.toHaveBeenCalled();
});
