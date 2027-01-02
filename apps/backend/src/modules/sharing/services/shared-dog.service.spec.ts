import { NotFoundException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockDeep } from "vitest-mock-extended";
import { PrismaService } from "@/core/prisma/prisma.service";
import { DogAvatarsService } from "@/modules/dogs/avatars/avatars.service";
import { analyticsActor } from "@/shared/analytics/analytics-events";
import { SharedDogService } from "./shared-dog.service";

const dog = {
  id: "dog-a",
  userId: "user-a",
  name: "Mája",
  breed: "Border collie",
  birthDate: null,
  avatarVersion: "v1",
  archivedAt: null as Date | null,
  user: { name: "Jana" },
};

const completedOnly = {
  dogId: "dog-a",
  kind: "exercise",
  deletedAt: null,
};

describe("shared dog (public link)", () => {
  const prisma = mockDeep<PrismaService>();
  const avatars = mockDeep<DogAvatarsService>();
  const service = new SharedDogService(prisma, avatars);
  // groupBy's overloads hide the mock helpers from the deep mock's type.
  const groupBy = vi.mocked(
    prisma.scheduledExercise.groupBy as unknown as (
      ...args: unknown[]
    ) => Promise<unknown>,
  );

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.dogShare.findUnique.mockResolvedValue({ dog } as never);
    prisma.dogDiscipline.findMany.mockResolvedValue([]);
    prisma.dogGoal.findMany.mockResolvedValue([]);
    groupBy.mockResolvedValue([] as never);
    prisma.scheduledExercise.findMany.mockResolvedValue([]);
    prisma.exercise.findMany.mockResolvedValue([]);
  });

  it("stores only the action and a pseudonymous link key for an active share", async () => {
    prisma.dogShare.findUnique.mockResolvedValue({ id: "link" } as never);
    prisma.sharedPageEvent.create.mockResolvedValue({ id: "click" } as never);
    await expect(service.recordVisit("secret", "clicked")).resolves.toBe(
      "click",
    );
    expect(prisma.sharedPageEvent.create).toHaveBeenCalledWith({
      data: { type: "clicked", linkHash: analyticsActor("share:link") },
      select: { id: true },
    });
    prisma.dogShare.findUnique.mockResolvedValue(null);
    await expect(service.recordVisit("secret", "opened")).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.sharedPageEvent.create).toHaveBeenCalledTimes(1);
  });

  it("answers 404 for an unknown or revoked token on every endpoint", async () => {
    prisma.dogShare.findUnique.mockResolvedValue(null);
    for (const action of [
      () => service.getSummary("bad", null),
      () => service.getExercise("bad", "e1"),
      () => service.getAvatar("bad"),
    ])
      await expect(action()).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.dogGoal.findMany).not.toHaveBeenCalled();
    expect(avatars.getSharedAvatar).not.toHaveBeenCalled();
  });

  it("keeps working for an archived dog", async () => {
    prisma.dogShare.findUnique.mockResolvedValue({
      dog: { ...dog, archivedAt: new Date() },
    } as never);
    const summary = await service.getSummary("token", null);
    expect(summary.dog).toEqual({
      name: "Mája",
      breed: "Border collie",
      birthDate: null,
      avatarVersion: "v1",
    });
    expect(summary.handler).toEqual({ name: "Jana" });
  });

  it("lists disciplines with goals and their progress, hiding ones without goals", async () => {
    prisma.dogDiscipline.findMany.mockResolvedValue([
      { discipline: { id: "d1", name: "Obedience" } },
      { discipline: { id: "d2", name: "Agility" } },
    ] as never);
    prisma.dogGoal.findMany.mockResolvedValue([
      {
        status: "completed",
        goal: { id: "g1", name: "Recall", disciplineId: "d1" },
        exercises: [
          { status: "mastered", exercise: { id: "e1", name: "Come" } },
          { status: "paused", exercise: { id: "e2", name: "Stay" } },
        ],
      },
      {
        status: "in_progress",
        goal: { id: "g2", name: "Heel", disciplineId: "d1" },
        exercises: [],
      },
    ] as never);
    prisma.exercise.findMany.mockResolvedValue([
      { id: "e1", goal: { disciplineId: "d1" } },
      { id: "e2", goal: { disciplineId: "d1" } },
    ] as never);
    groupBy.mockResolvedValue([
      { exerciseId: "e1", _sum: { rating: 9 }, _count: { rating: 2 } },
      { exerciseId: "e2", _sum: { rating: 3 }, _count: { rating: 2 } },
    ] as never);
    const completedAt = new Date("2026-12-01T17:00:00Z");
    prisma.scheduledExercise.findMany.mockResolvedValue([
      {
        exerciseId: "e1",
        completedAt,
        rating: 5,
        successfulAttempts: 8,
        totalAttempts: 10,
        note: "First clean recall",
      },
    ] as never);

    const summary = await service.getSummary("token", null);

    expect(summary.stats).toEqual({
      disciplineCount: 1,
      goalCount: 2,
      completedGoalCount: 1,
      averageRating: 3,
    });
    expect(summary.disciplines).toEqual([
      {
        id: "d1",
        name: "Obedience",
        goalCount: 2,
        completedGoalCount: 1,
        averageRating: 3,
        goals: [
          {
            id: "g1",
            name: "Recall",
            status: "completed",
            exercises: [
              {
                id: "e1",
                name: "Come",
                status: "mastered",
                lastTraining: {
                  completedAt,
                  rating: 5,
                  successfulAttempts: 8,
                  totalAttempts: 10,
                  note: "First clean recall",
                },
              },
              { id: "e2", name: "Stay", status: "paused", lastTraining: null },
            ],
          },
          { id: "g2", name: "Heel", status: "in_progress", exercises: [] },
        ],
      },
    ]);
  });

  it("reads only completed exercise trainings: no lessons, plans or deleted ones", async () => {
    prisma.dogDiscipline.findMany.mockResolvedValue([
      { discipline: { id: "d1", name: "Obedience" } },
    ] as never);
    prisma.dogGoal.findMany.mockResolvedValue([
      {
        status: "in_progress",
        goal: { id: "g1", name: "Recall", disciplineId: "d1" },
        exercises: [{ status: "in_progress", exercise: { id: "e1" } }],
      },
    ] as never);
    await service.getSummary("token", null);
    expect(prisma.scheduledExercise.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          ...completedOnly,
          completedAt: { gte: expect.any(Date), lte: expect.any(Date) },
        }),
      }),
    );
    expect(prisma.scheduledExercise.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          ...completedOnly,
          completedAt: { not: null, lte: expect.any(Date) },
          exerciseId: { in: ["e1"] },
        },
      }),
    );
  });

  it("marks the owner only for the owner's session", async () => {
    await expect(service.getSummary("token", "user-a")).resolves.toMatchObject({
      viewer: { isOwner: true, dogId: "dog-a" },
    });
    for (const viewer of ["user-b", null])
      await expect(service.getSummary("token", viewer)).resolves.toMatchObject({
        viewer: { isOwner: false, dogId: null },
      });
  });

  it("returns 404 for an exercise not assigned to the dog", async () => {
    prisma.dogExercise.findUnique.mockResolvedValue(null);
    await expect(service.getExercise("token", "e9")).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.dogExercise.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { dogId_exerciseId: { dogId: "dog-a", exerciseId: "e9" } },
      }),
    );
    expect(prisma.scheduledExercise.findMany).not.toHaveBeenCalled();
  });

  it("returns an exercise's completed history with notes and never videos", async () => {
    const goal = {
      id: "g1",
      name: "Recall",
      discipline: { id: "d1", name: "Obedience" },
    };
    const step = { id: "s1", text: "Call once." };
    // Stored rows can carry more than the public page may show.
    const exercise = {
      id: "e1",
      name: "Come",
      procedure: null,
      steps: [{ ...step, internal: "x" }],
      goal,
    };
    const publicExercise = {
      id: "e1",
      name: "Come",
      procedure: null,
      steps: [step],
      goal,
    };
    const startsAt = new Date("2026-11-30T08:00:00Z");
    const completedAt = new Date("2026-11-30T08:10:00Z");
    prisma.dogExercise.findUnique.mockResolvedValue({
      status: "in_progress",
      dogGoal: { status: "paused" },
      exercise,
    } as never);
    prisma.scheduledExercise.findMany.mockResolvedValue([
      {
        id: "t1",
        kind: "exercise",
        dogId: "dog-a",
        exerciseId: "e1",
        startsAt,
        durationMinutes: 10,
        rating: 4,
        successfulAttempts: 3,
        totalAttempts: 4,
        elapsedSeconds: null,
        note: "Good focus",
        completedAt,
        undoToken: "secret",
        dog: { id: "dog-a", name: "Mája", avatarVersion: "v1", userId: "u" },
        exercise,
      },
    ] as never);

    const result = await service.getExercise("token", "e1");

    expect(result).toStrictEqual({
      dog: { id: "", name: "Mája", avatarVersion: null, archivedAt: null },
      exercise: {
        ...publicExercise,
        assigned: true,
        status: "in_progress",
        goalStatus: "paused",
      },
      events: [
        {
          id: "t1",
          kind: "exercise",
          dogId: "",
          exerciseId: "e1",
          startsAt,
          durationMinutes: 10,
          rating: 4,
          successfulAttempts: 3,
          totalAttempts: 4,
          elapsedSeconds: null,
          note: "Good focus",
          completedAt,
          dog: { id: "", name: "Mája", avatarVersion: null },
          exercise: publicExercise,
          paused: true,
          hasVideo: false,
        },
      ],
    });
    const [query] = prisma.scheduledExercise.findMany.mock.calls[0];
    expect(query?.where).toEqual({
      ...completedOnly,
      completedAt: { not: null },
      exerciseId: "e1",
    });
    expect(query?.select).not.toHaveProperty("undoToken");
    expect(query?.select).not.toHaveProperty("undoState");
    expect(query?.select).not.toHaveProperty("deletedAt");
    expect(prisma.video.findMany).not.toHaveBeenCalled();
  });

  it("serves the shared dog's avatar without an ownership check", async () => {
    const avatar = { bytes: Buffer.from("x"), version: "v1", mimeType: "x" };
    avatars.getSharedAvatar.mockResolvedValue(avatar);
    await expect(service.getAvatar("token")).resolves.toBe(avatar);
    expect(avatars.getSharedAvatar).toHaveBeenCalledWith("dog-a");
  });
});
