import { NotFoundException } from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import { PrismaService } from "@/core/prisma/prisma.service";
import { DogMilestonesService } from "./dog-milestones.service";

describe("dog milestones", () => {
  const prisma = mockDeep<PrismaService>();
  const service = new DogMilestonesService(prisma);
  const now = new Date("2026-11-30T12:00:00Z");
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
  });
  afterEach(() => vi.useRealTimers());

  it("rejects another handler's dog before reading history", async () => {
    prisma.dog.findFirst.mockResolvedValue(null);
    await expect(service.get("user-a", "dog-b")).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.dog.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "dog-b", userId: "user-a" } }),
    );
    expect(prisma.scheduledExercise.findMany).not.toHaveBeenCalled();
  });

  it("reads completed, not deleted trainings oldest first and completed goals", async () => {
    const first = new Date("2026-11-01T08:00:00Z");
    const goalDone = new Date("2026-11-20T08:00:00Z");
    prisma.dog.findFirst.mockResolvedValue({ id: "dog-a" } as never);
    prisma.scheduledExercise.findMany.mockResolvedValue([
      { completedAt: first },
    ] as never);
    prisma.dogGoal.findMany.mockResolvedValue([
      { completedAt: goalDone, goal: { id: "g1", name: "Recall" } },
    ] as never);
    const result = await service.get("user-a", "dog-a");
    expect(prisma.scheduledExercise.findMany).toHaveBeenCalledWith({
      where: {
        dogId: "dog-a",
        deletedAt: null,
        completedAt: { not: null, lte: now },
      },
      select: { completedAt: true },
      orderBy: { completedAt: "asc" },
    });
    expect(prisma.dogGoal.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          dogId: "dog-a",
          status: "completed",
          completedAt: { not: null },
        },
      }),
    );
    expect(result).toEqual({
      items: [
        {
          kind: "goal",
          goal: { id: "g1", name: "Recall" },
          reachedAt: goalDone,
        },
        { kind: "trainings", count: 1, reachedAt: first },
      ],
      next: { count: 50, remaining: 49 },
    });
  });
});

// Free/locked-dog boundaries are covered in subscription-access.spec.ts.
vi.mock("@/shared/subscription/subscription-access", async (original) => ({
  ...(await original<object>()),
  assertDogAccess: async () => {},
}));
